<?php

namespace App\Services;

use App\Models\PermissionRequest;
use App\Models\FieldWorkRequest;
use App\Models\User;
use App\Notifications\AppNotification;
use Illuminate\Support\Facades\Notification;

class RequestNotifier
{
    public function notifyApprovers(PermissionRequest|FieldWorkRequest $request, User $requester, string $type): void
    {
        $approverPermission = $type === 'permission'
            ? 'approve_permission_requests'
            : 'approve_field_work';

        $recipients = User::query()
            ->active()
            ->whereKeyNot($requester->id)
            ->where(function ($query) use ($request, $requester) {
                $query->where(function ($officeQuery) use ($request) {
                    $officeQuery->where('level', User::LEVEL_OFFICE)
                        ->where('office_id', $request->office_id);
                })->orWhere(function ($departmentQuery) use ($request, $requester) {
                    $departmentQuery->where('level', User::LEVEL_DEPARTMENT)
                        ->where('department_id', $requester->department_id);
                });
            })
            ->get()
            ->filter(fn (User $user) => $user->hasPermission($approverPermission));

        $title = $type === 'permission' ? 'New permission request' : 'New field work request';
        $message = $requester->name.' submitted '.($type === 'permission' ? 'a permission' : 'a field work').' request.';

        Notification::send($recipients, new AppNotification(
            title: $title,
            message: $message,
            url: $type === 'permission' ? '/permission-requests' : '/field-work',
            type: 'request_submitted',
        ));
    }

    public function notifyRequester(User $requester, string $title, string $message, string $url, string $status): void
    {
        $requester->notify(new AppNotification(
            title: $title,
            message: $message,
            url: $url,
            type: 'request_'.$status,
        ));
    }

    public function notifyDepartmentManagers(FieldWorkRequest $request, string $title, string $message, ?int $exceptUserId = null): void
    {
        $recipients = User::query()
            ->active()
            ->where('level', User::LEVEL_DEPARTMENT)
            ->where('department_id', $request->department_id)
            ->when($exceptUserId, fn ($query) => $query->whereKeyNot($exceptUserId))
            ->get()
            ->filter(fn (User $user) => $user->hasPermission('approve_field_work'));

        Notification::send($recipients, new AppNotification(
            title: $title,
            message: $message,
            url: '/field-work',
            type: 'request_approved',
        ));
    }
}
