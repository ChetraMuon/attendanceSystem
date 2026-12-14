<?php

namespace App\Http\Controllers;

use App\Http\Requests\ApproveRequest;
use App\Http\Requests\PermissionRequestStoreRequest;
use App\Http\Requests\RejectRequest;
use App\Http\Resources\PermissionRequestResource;
use App\Models\PermissionRequest;
use App\Models\RequestApproval;
use App\Services\ActivityLogger;
use App\Services\RequestNotifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PermissionRequestController extends Controller
{
    public function __construct(private readonly RequestNotifier $notifier)
    {
    }

    public function index(Request $request)
    {
        $actor = $request->user();
        $perPage = min(max((int) $request->integer('per_page', 15), 1), 100);

        $query = PermissionRequest::query()
            ->with([
                'user:id,name,employee_code,email,office_id,department_id',
                'user.roles.permissions', 'user.directPermissions',
                'reviewer:id,name', 'reviewer.roles.permissions', 'reviewer.directPermissions',
                'department:id,name,code', 'office:id,name,code',
                'photos', 'approvals.approver',
            ])
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')->toString()))
            ->when($request->filled('type'), fn ($q) => $q->where('type', $request->string('type')->toString()))
            ->when($request->filled('date_from'), fn ($q) => $q->whereDate('request_date', '>=', $request->date('date_from')->toDateString()))
            ->when($request->filled('date_to'), fn ($q) => $q->whereDate('request_date', '<=', $request->date('date_to')->toDateString()))
            ->when($request->filled('user_id'), fn ($q) => $q->where('user_id', $request->integer('user_id')))
            ->when($request->filled('office_id'), fn ($q) => $q->where('office_id', $request->integer('office_id')))
            ->when($request->filled('department_id'), fn ($q) => $q->where('department_id', $request->integer('department_id')))
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->whereHas('user', fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('employee_code', 'like', "%{$search}%"));
            });

        if ($actor->isStaff()) {
            $query->where('user_id', $actor->id);
        } elseif ($actor->isDepartmentLevel()) {
            $query->where('department_id', $actor->department_id);
        } elseif ($actor->isOfficeLevel()) {
            $query->where('office_id', $actor->office_id);
        }

        $requests = $query->latest()->paginate($perPage);

        return $this->paginated($requests, 'Permission requests loaded.', fn (PermissionRequest $item) => new PermissionRequestResource($item));
    }

    public function store(PermissionRequestStoreRequest $request)
    {
        $user = $request->user();
        $data = $request->validated();
        $paths = [];
        $photos = [];

        try {
            foreach ($request->file('photos', []) as $file) {
                $path = $file->store('permission-requests/'.$user->id, 'local');
                $paths[] = $path;
                $photos[] = [
                    'path' => $path,
                    'original_name' => $file->getClientOriginalName(),
                    'mime_type' => $file->getMimeType(),
                    'size' => $file->getSize(),
                ];
            }

            $permissionRequest = DB::transaction(function () use ($user, $data, $photos) {
                $permissionRequest = PermissionRequest::create([
                    'user_id' => $user->id,
                    'department_id' => $user->department_id,
                    'office_id' => $user->office_id,
                    'type' => $data['type'],
                    'request_date' => $data['request_date'],
                    'start_time' => $data['start_time'],
                    'end_time' => $data['end_time'],
                    'reason' => $data['reason'],
                    'description' => $data['description'] ?? null,
                    'status' => PermissionRequest::STATUS_PENDING,
                    'latitude' => $data['latitude'],
                    'longitude' => $data['longitude'],
                    'accuracy' => $data['accuracy'] ?? null,
                    'location_address' => $data['location_address'] ?? null,
                    'submitted_at' => now(),
                ]);

                if ($photos) {
                    $permissionRequest->photos()->createMany($photos);
                }

                return $permissionRequest;
            });
        } catch (\Throwable $exception) {
            foreach ($paths as $path) {
                Storage::disk('local')->delete($path);
            }

            throw $exception;
        }

        ActivityLogger::log('permission_request.submitted', $user->name.' submitted a permission request', $permissionRequest, [
            'type' => $permissionRequest->type,
            'request_date' => $permissionRequest->request_date->toDateString(),
        ]);

        $this->notifier->notifyApprovers($permissionRequest, $user, 'permission');

        return $this->success(
            new PermissionRequestResource($permissionRequest->load(['user', 'photos', 'office', 'department', 'approvals'])),
            'Permission request submitted successfully.',
            null,
            201
        );
    }

    public function show(Request $request, PermissionRequest $permissionRequest)
    {
        $this->authorize('view', $permissionRequest);

        $permissionRequest->load([
            'user.department', 'user.office', 'user.roles.permissions', 'user.directPermissions',
            'reviewer', 'department', 'office', 'photos', 'approvals.approver',
        ]);

        return $this->success(new PermissionRequestResource($permissionRequest));
    }

    public function approve(ApproveRequest $request, PermissionRequest $permissionRequest)
    {
        return $this->review($request, $permissionRequest, PermissionRequest::STATUS_APPROVED);
    }

    public function reject(RejectRequest $request, PermissionRequest $permissionRequest)
    {
        return $this->review($request, $permissionRequest, PermissionRequest::STATUS_REJECTED);
    }

    private function review(Request $request, PermissionRequest $permissionRequest, string $status)
    {
        $this->authorize('approve', $permissionRequest);

        if (! $permissionRequest->isPending()) {
            return $this->error('This request has already been reviewed.', 409);
        }

        $actor = $request->user();
        $comment = $request->input('comment');

        DB::transaction(function () use ($permissionRequest, $actor, $status, $comment) {
            $permissionRequest->update([
                'status' => $status,
                'reviewed_by' => $actor->id,
                'reviewed_at' => now(),
                'review_comment' => $comment,
            ]);

            RequestApproval::create([
                'requestable_type' => PermissionRequest::class,
                'requestable_id' => $permissionRequest->id,
                'approver_id' => $actor->id,
                'action' => $status,
                'comment' => $comment,
            ]);
        });

        ActivityLogger::log(
            'permission_request.'.$status,
            $actor->name.' '.$status.' a permission request from '.$permissionRequest->user->name,
            $permissionRequest
        );

        $this->notifier->notifyRequester(
            $permissionRequest->user,
            'Permission request '.$status,
            'Your permission request for '.$permissionRequest->request_date->format('M d, Y').' was '.$status.'.'.($comment ? ' Comment: '.$comment : ''),
            '/permission-requests',
            $status
        );

        return $this->success(
            new PermissionRequestResource($permissionRequest->fresh()->load(['user', 'reviewer', 'photos', 'approvals.approver', 'office', 'department'])),
            'Permission request '.$status.'.'
        );
    }

    public function photo(Request $request, PermissionRequest $permissionRequest, int $photo)
    {
        $this->authorize('view', $permissionRequest);
        $photoModel = $permissionRequest->photos()->findOrFail($photo);

        $disk = Storage::disk('local');

        if (! $disk->exists($photoModel->path)) {
            return $this->error('Photo not found.', 404);
        }

        return response()->file($disk->path($photoModel->path), [
            'Content-Type' => $photoModel->mime_type ?: 'application/octet-stream',
            'Content-Disposition' => 'inline; filename="'.Str::slug(pathinfo($photoModel->original_name ?? 'photo', PATHINFO_FILENAME)).'.'.pathinfo($photoModel->path, PATHINFO_EXTENSION).'"',
            'Cache-Control' => 'private, max-age=300',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
