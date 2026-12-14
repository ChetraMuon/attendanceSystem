<?php

namespace App\Http\Controllers;

use App\Http\Requests\ChangePasswordRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Resources\AttendanceResource;
use App\Http\Resources\UserResource;
use App\Models\Attendance;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    public function login(LoginRequest $request)
    {
        $login = trim($request->string('login')->toString());

        $user = User::query()
            ->where('email', $login)
            ->orWhere('username', $login)
            ->first();

        if (! $user || ! Hash::check($request->string('password')->toString(), $user->password)) {
            return $this->error('The provided credentials are incorrect.', 422);
        }

        if (! $user->is_active) {
            return $this->error('Your account has been deactivated. Please contact an administrator.', 403);
        }

        $user->load(['department', 'office', 'staffProfile', 'roles.permissions', 'directPermissions']);
        $user->forceFill(['last_login_at' => now()])->save();

        $token = $user->createToken($request->string('device_name')->toString() ?: 'attendance-web', ['*']);

        ActivityLogger::log('auth.login', $user->name.' signed in', $user, ['ip' => $request->ip()]);

        $today = Attendance::with('locations')
            ->where('user_id', $user->id)
            ->where('attendance_date', now()->toDateString())
            ->first();

        return $this->success([
            'token' => $token->plainTextToken,
            'token_type' => 'Bearer',
            'user' => new UserResource($user),
            'today_attendance' => $today ? new AttendanceResource($today) : null,
            'home_route' => $this->homeRoute($user),
        ], 'Login successful');
    }

    public function me(Request $request)
    {
        $user = $request->user();
        $user->load(['department', 'office', 'staffProfile', 'roles.permissions', 'directPermissions']);

        $today = Attendance::with('locations')
            ->where('user_id', $user->id)
            ->where('attendance_date', now()->toDateString())
            ->first();

        return $this->success([
            'user' => new UserResource($user),
            'today_attendance' => $today ? new AttendanceResource($today) : null,
            'home_route' => $this->homeRoute($user),
        ]);
    }

    public function logout(Request $request)
    {
        $user = $request->user();
        ActivityLogger::log('auth.logout', $user->name.' signed out', $user);
        $user->currentAccessToken()?->delete();

        return $this->success(null, 'Signed out successfully.');
    }

    public function changePassword(ChangePasswordRequest $request)
    {
        $user = $request->user();

        if (! Hash::check($request->string('current_password')->toString(), $user->password)) {
            return $this->error('The current password is incorrect.', 422, ['current_password' => ['The current password is incorrect.']]);
        }

        $user->forceFill([
            'password' => Hash::make($request->string('password')->toString()),
        ])->save();

        $currentTokenId = $user->currentAccessToken()?->id;
        $user->tokens()->when($currentTokenId, fn ($query) => $query->where('id', '!=', $currentTokenId))->delete();

        ActivityLogger::log('auth.password_changed', $user->name.' changed their password', $user);

        return $this->success(null, 'Password changed successfully.');
    }

    public function updateProfile(Request $request)
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'email' => ['sometimes', 'required', 'email', 'max:150', Rule::unique('users', 'email')->ignore($user->id)],
            'username' => ['nullable', 'string', 'max:60', 'alpha_dash', Rule::unique('users', 'username')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:30'],
            'job_title' => ['nullable', 'string', 'max:100'],
        ]);

        $user->update($data);
        $user->load(['department', 'office', 'staffProfile', 'roles.permissions', 'directPermissions']);

        ActivityLogger::log('profile.updated', $user->name.' updated their profile', $user);

        return $this->success(new UserResource($user), 'Profile updated successfully.');
    }

    private function homeRoute(User $user): string
    {
        return '/dashboard';
    }
}
