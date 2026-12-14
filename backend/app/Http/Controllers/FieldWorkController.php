<?php

namespace App\Http\Controllers;

use App\Http\Requests\ApproveRequest;
use App\Http\Requests\FieldWorkStoreRequest;
use App\Http\Requests\RejectRequest;
use App\Http\Resources\FieldWorkRequestResource;
use App\Models\FieldWorkRequest;
use App\Models\RequestApproval;
use App\Services\ActivityLogger;
use App\Services\RequestNotifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class FieldWorkController extends Controller
{
    public function __construct(private readonly RequestNotifier $notifier)
    {
    }

    public function index(Request $request)
    {
        $actor = $request->user();
        $perPage = min(max((int) $request->integer('per_page', 15), 1), 100);

        $query = FieldWorkRequest::query()
            ->with([
                'user:id,name,employee_code,email,office_id,department_id',
                'user.roles.permissions', 'user.directPermissions',
                'reviewer:id,name', 'reviewer.roles.permissions', 'reviewer.directPermissions',
                'department:id,name,code', 'office:id,name,code',
                'photos', 'approvals.approver',
            ])
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')->toString()))
            ->when($request->filled('date_from'), fn ($q) => $q->whereDate('work_date', '>=', $request->date('date_from')->toDateString()))
            ->when($request->filled('date_to'), fn ($q) => $q->whereDate('work_date', '<=', $request->date('date_to')->toDateString()))
            ->when($request->filled('user_id'), fn ($q) => $q->where('user_id', $request->integer('user_id')))
            ->when($request->filled('office_id'), fn ($q) => $q->where('office_id', $request->integer('office_id')))
            ->when($request->filled('department_id'), fn ($q) => $q->where('department_id', $request->integer('department_id')))
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(fn ($q) => $q->where('title', 'like', "%{$search}%")
                    ->orWhere('destination', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($userQuery) => $userQuery->where('name', 'like', "%{$search}%")));
            });

        if ($actor->isStaff()) {
            $query->where('user_id', $actor->id);
        } elseif ($actor->isDepartmentLevel()) {
            $query->where('department_id', $actor->department_id);
        } elseif ($actor->isOfficeLevel()) {
            $query->where('office_id', $actor->office_id);
        }

        $requests = $query->latest()->paginate($perPage);

        return $this->paginated($requests, 'Field work requests loaded.', fn (FieldWorkRequest $item) => new FieldWorkRequestResource($item));
    }

    public function store(FieldWorkStoreRequest $request)
    {
        $user = $request->user();
        $data = $request->validated();
        $paths = [];
        $photos = [];

        try {
            foreach ($request->file('photos', []) as $file) {
                $path = $file->store('field-work/'.$user->id, 'local');
                $paths[] = $path;
                $photos[] = [
                    'path' => $path,
                    'original_name' => $file->getClientOriginalName(),
                    'mime_type' => $file->getMimeType(),
                    'size' => $file->getSize(),
                ];
            }

            $fieldWork = DB::transaction(function () use ($user, $data, $photos) {
                $fieldWork = FieldWorkRequest::create([
                    'user_id' => $user->id,
                    'department_id' => $user->department_id,
                    'office_id' => $user->office_id,
                    'title' => $data['title'],
                    'destination' => $data['destination'],
                    'work_date' => $data['work_date'],
                    'start_time' => $data['start_time'],
                    'expected_end_time' => $data['expected_end_time'],
                    'description' => $data['description'] ?? null,
                    'status' => FieldWorkRequest::STATUS_PENDING,
                    'latitude' => $data['latitude'],
                    'longitude' => $data['longitude'],
                    'accuracy' => $data['accuracy'] ?? null,
                    'location_address' => $data['location_address'] ?? null,
                    'submitted_at' => now(),
                ]);

                if ($photos) {
                    $fieldWork->photos()->createMany($photos);
                }

                return $fieldWork;
            });
        } catch (\Throwable $exception) {
            foreach ($paths as $path) {
                Storage::disk('local')->delete($path);
            }

            throw $exception;
        }

        ActivityLogger::log('field_work.submitted', $user->name.' submitted a field work request', $fieldWork, [
            'destination' => $fieldWork->destination,
            'work_date' => $fieldWork->work_date->toDateString(),
        ]);

        $this->notifier->notifyApprovers($fieldWork, $user, 'field_work');

        return $this->success(
            new FieldWorkRequestResource($fieldWork->load(['user', 'photos', 'office', 'department', 'approvals'])),
            'Field work request submitted successfully.',
            null,
            201
        );
    }

    public function show(Request $request, FieldWorkRequest $fieldWork)
    {
        $this->authorize('view', $fieldWork);

        $fieldWork->load([
            'user.department', 'user.office', 'user.roles.permissions', 'user.directPermissions',
            'reviewer', 'department', 'office', 'photos', 'approvals.approver',
        ]);

        return $this->success(new FieldWorkRequestResource($fieldWork));
    }

    public function approve(ApproveRequest $request, FieldWorkRequest $fieldWork)
    {
        return $this->review($request, $fieldWork, FieldWorkRequest::STATUS_APPROVED);
    }

    public function reject(RejectRequest $request, FieldWorkRequest $fieldWork)
    {
        return $this->review($request, $fieldWork, FieldWorkRequest::STATUS_REJECTED);
    }

    private function review(Request $request, FieldWorkRequest $fieldWork, string $status)
    {
        $this->authorize('approve', $fieldWork);

        if (! $fieldWork->isPending()) {
            return $this->error('This request has already been reviewed.', 409);
        }

        $actor = $request->user();
        $comment = $request->input('comment');

        DB::transaction(function () use ($fieldWork, $actor, $status, $comment) {
            $fieldWork->update([
                'status' => $status,
                'reviewed_by' => $actor->id,
                'reviewed_at' => now(),
                'review_comment' => $comment,
            ]);

            RequestApproval::create([
                'requestable_type' => FieldWorkRequest::class,
                'requestable_id' => $fieldWork->id,
                'approver_id' => $actor->id,
                'action' => $status,
                'comment' => $comment,
            ]);
        });

        ActivityLogger::log(
            'field_work.'.$status,
            $actor->name.' '.$status.' a field work request from '.$fieldWork->user->name,
            $fieldWork
        );

        $this->notifier->notifyRequester(
            $fieldWork->user,
            'Field work request '.$status,
            'Your field work request "'.$fieldWork->title.'" was '.$status.'.'.($comment ? ' Comment: '.$comment : ''),
            '/field-work',
            $status
        );

        return $this->success(
            new FieldWorkRequestResource($fieldWork->fresh()->load(['user', 'reviewer', 'photos', 'approvals.approver', 'office', 'department'])),
            'Field work request '.$status.'.'
        );
    }

    public function photo(Request $request, FieldWorkRequest $fieldWork, int $photo)
    {
        $this->authorize('view', $fieldWork);
        $photoModel = $fieldWork->photos()->findOrFail($photo);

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
