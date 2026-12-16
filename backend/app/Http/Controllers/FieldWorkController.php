<?php

namespace App\Http\Controllers;

use App\Http\Requests\ApproveRequest;
use App\Http\Requests\FieldWorkStoreRequest;
use App\Http\Requests\RejectRequest;
use App\Http\Resources\FieldWorkRequestResource;
use App\Models\AssignmentTitle;
use App\Models\FieldWorkRequest;
use App\Models\RequestApproval;
use App\Services\ActivityLogger;
use App\Services\RequestNotifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use App\Models\User;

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
                'user:id,name,employee_code,email,avatar_path,office_id,department_id',
                'user.roles.permissions', 'user.directPermissions',
                'reviewer:id,name,avatar_path', 'reviewer.roles.permissions', 'reviewer.directPermissions',
                'assignedBy:id,name,avatar_path',
                'department:id,name,code', 'office:id,name,code',
                'photos', 'approvals.approver', 'assignedBy:id,name,avatar_path',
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
        if ($user->isStaff()) {
            return $this->error('Staff members confirm field work assignments sent by managers. They cannot submit a new field work assignment.', 403);
        }

        $data = $request->validated();
        $paths = [];
        $photos = [];
        $isManager = ! $user->isStaff();
        $assignee = $isManager ? User::active()->findOrFail((int) $data['user_id']) : $user;

        if ($assignee->level !== User::LEVEL_STAFF) {
            return $this->error('Field work can only be assigned to staff accounts.', 422);
        }

        if ($user->isDepartmentLevel() && (int) $assignee->department_id !== (int) $user->department_id) {
            return $this->error('You can only assign field work within your department.', 403);
        }
        if ($user->isOfficeLevel() && (int) $assignee->office_id !== (int) $user->office_id) {
            return $this->error('You can only assign field work within your office.', 403);
        }

        $assignmentTitle = AssignmentTitle::query()
            ->whereKey((int) $data['assignment_title_id'])
            ->where('department_id', $assignee->department_id)
            ->where('is_active', true)
            ->first();

        if (! $assignmentTitle) {
            return $this->error('Select an active assignment title from the staff member’s department.', 422);
        }

        try {
            foreach ($request->file('photos', []) as $file) {
                $path = $file->store('field-work/'.$assignee->id, 'local');
                $paths[] = $path;
                $photos[] = [
                    'path' => $path,
                    'original_name' => $file->getClientOriginalName(),
                    'mime_type' => $file->getMimeType(),
                    'size' => $file->getSize(),
                ];
            }

            $fieldWork = DB::transaction(function () use ($user, $assignee, $assignmentTitle, $data, $photos, $isManager) {
                $fieldWork = FieldWorkRequest::create([
                    'user_id' => $assignee->id,
                    'department_id' => $assignee->department_id,
                    'office_id' => $assignee->office_id,
                    'title' => $assignmentTitle->title,
                    'assignment_title_id' => $assignmentTitle->id,
                    'destination' => $data['destination'],
                    'work_date' => $data['work_date'],
                    'start_time' => $data['start_time'],
                    'expected_end_time' => $data['expected_end_time'],
                    'description' => $data['description'] ?? null,
                    'status' => FieldWorkRequest::STATUS_PENDING,
                    'assigned_by' => $isManager ? $user->id : null,
                    'reviewed_by' => null,
                    'reviewed_at' => null,
                    'review_comment' => null,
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

        $activityMessage = $isManager
            ? $user->name.' sent a field work request to '.$assignee->name
            : $user->name.' submitted a field work request';
        ActivityLogger::log('field_work.submitted', $activityMessage, $fieldWork, [
            'destination' => $fieldWork->destination,
            'work_date' => $fieldWork->work_date->toDateString(),
        ]);

        if ($isManager) {
            $this->notifier->notifyRequester(
                $assignee,
                'Field work assigned',
                $user->name.' sent field work "'.$fieldWork->title.'" for '.$fieldWork->work_date->toDateString().', '.$fieldWork->start_time.'-'.$fieldWork->expected_end_time.'. Please confirm.',
                '/field-work',
                'approved'
            );
        } else {
            $this->notifier->notifyApprovers($fieldWork, $user, 'field_work');
        }

        return $this->success(
            new FieldWorkRequestResource($fieldWork->load(['user', 'photos', 'office', 'department', 'approvals', 'assignedBy'])),
            $isManager ? 'Field work request sent to staff successfully.' : 'Field work request submitted successfully.',
            null,
            201
        );
    }

    public function show(Request $request, FieldWorkRequest $fieldWork)
    {
        $this->authorize('view', $fieldWork);

        $fieldWork->load([
            'user.department', 'user.office', 'user.roles.permissions', 'user.directPermissions',
            'reviewer', 'department', 'office', 'photos', 'approvals.approver', 'assignedBy',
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

    public function confirm(Request $request, FieldWorkRequest $fieldWork)
    {
        $actor = $request->user();

        if ((int) $fieldWork->user_id !== (int) $actor->id) {
            return $this->error('Only the assigned staff member can confirm this field work.', 403);
        }
        if (! $fieldWork->isPending() || ! $fieldWork->assigned_by) {
            return $this->error('This field work assignment cannot be confirmed.', 409);
        }

        DB::transaction(function () use ($fieldWork, $actor) {
            $fieldWork->update([
                'status' => FieldWorkRequest::STATUS_APPROVED,
                'reviewed_by' => $actor->id,
                'reviewed_at' => now(),
                'review_comment' => 'Confirmed by assigned staff.',
            ]);

            RequestApproval::create([
                'requestable_type' => FieldWorkRequest::class,
                'requestable_id' => $fieldWork->id,
                'approver_id' => $actor->id,
                'action' => FieldWorkRequest::STATUS_APPROVED,
                'comment' => 'Confirmed by assigned staff.',
            ]);
        });

        ActivityLogger::log(
            'field_work.confirmed',
            $actor->name.' confirmed assigned field work '.$fieldWork->title,
            $fieldWork
        );

        if ($fieldWork->assigned_by) {
            $manager = User::find($fieldWork->assigned_by);
            if ($manager) {
                $this->notifier->notifyRequester(
                    $manager,
                    'Field work confirmed',
                    $actor->name.' confirmed field work "'.$fieldWork->title.'".',
                    '/field-work',
                    'approved'
                );
            }
        }

        $this->notifier->notifyDepartmentManagers(
            $fieldWork,
            'Field work confirmed',
            $actor->name.' confirmed field work "'.$fieldWork->title.'" in '.$fieldWork->department?->name.'.',
            $fieldWork->assigned_by
        );

        return $this->success(
            new FieldWorkRequestResource($fieldWork->fresh()->load(['user', 'reviewer', 'assignedBy', 'photos', 'approvals.approver', 'office', 'department'])),
            'Field work assignment confirmed successfully.'
        );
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
