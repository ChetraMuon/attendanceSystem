<?php

use App\Http\Middleware\EnsureAccountIsActive;
use App\Http\Middleware\EnsurePermission;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->alias([
            'active' => EnsureAccountIsActive::class,
            'permission' => EnsurePermission::class,
        ]);
        $middleware->redirectGuestsTo(fn (Request $request) =>
            $request->is('api/*') || $request->expectsJson()
                ? null
                : '/#/login'
        );

        // The edge Nginx proxy is the only ingress. It overwrites forwarding
        // headers with the real socket address before reaching PHP-FPM.
        if (env('TRUSTED_PROXIES')) {
            $trusted = env('TRUSTED_PROXIES') === '*'
                ? '*'
                : array_map('trim', explode(',', (string) env('TRUSTED_PROXIES')));

            $middleware->trustProxies(at: $trusted);
        }
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson()
        );

        $exceptions->render(function (ValidationException $exception, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            $errors = $exception->validator->errors()->toArray();

            return response()->json([
                'success' => false,
                'message' => collect($errors)->flatten()->first() ?? 'The given data was invalid.',
                'errors' => $errors,
                'data' => null,
            ], 422);
        });

        $exceptions->render(function (AuthenticationException $exception, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated. Please sign in to continue.',
                'errors' => null,
                'data' => null,
            ], 401);
        });

        $exceptions->render(function (AuthorizationException $exception, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            return response()->json([
                'success' => false,
                'message' => $exception->getMessage() ?: 'You are not authorized to perform this action.',
                'errors' => null,
                'data' => null,
            ], 403);
        });

        $exceptions->render(function (ModelNotFoundException|NotFoundHttpException $exception, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            return response()->json([
                'success' => false,
                'message' => 'The requested resource was not found.',
                'errors' => null,
                'data' => null,
            ], 404);
        });

        $exceptions->render(function (ThrottleRequestsException $exception, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            return response()->json([
                'success' => false,
                'message' => 'Too many attempts. Please wait and try again.',
                'errors' => null,
                'data' => null,
            ], 429);
        });

        $exceptions->render(function (HttpExceptionInterface $exception, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            $status = $exception->getStatusCode();

            return response()->json([
                'success' => false,
                'message' => $exception->getMessage() ?: (Response::$statusTexts[$status] ?? 'Request failed.'),
                'errors' => null,
                'data' => null,
            ], $status);
        });

        $exceptions->render(function (\Throwable $exception, Request $request) {
            if (! $request->is('api/*') || app()->environment('testing')) {
                return null;
            }

            report($exception);

            return response()->json([
                'success' => false,
                'message' => config('app.debug')
                    ? $exception->getMessage()
                    : 'A server error occurred. Please try again or contact support.',
                'errors' => null,
                'data' => null,
            ], 500);
        });
    })->create();
