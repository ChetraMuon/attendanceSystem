<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\FieldWorkRequest;
use App\Models\PermissionRequest;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class ReportService
{
    /**
     * Build the complete attendance report payload for the actor's scope.
     *
     * @param  array{department_id?: int|null, office_id?: int|null, user_id?: int|null, staff_position_id?: int|null, status?: string|null}  $filters
     */
    public function attendanceReport(User $actor, Carbon $from, Carbon $to, array $filters = []): array
    {
        $from = $from->copy()->startOfDay();
        $to = $to->copy()->startOfDay();
        $days = $from->diffInDays($to) + 1;

        $staffQuery = User::query()
            ->where('level', User::LEVEL_STAFF)
            ->active()
            ->select(['id', 'name', 'employee_code', 'avatar_path', 'job_title', 'department_id', 'office_id', 'staff_position_id'])
            ->with(['department:id,name', 'office:id,name', 'staffPosition:id,title']);

        if ($actor->isStaff()) {
            $staffQuery->whereKey($actor->id);
        } elseif ($actor->isDepartmentLevel()) {
            $staffQuery->where('department_id', $actor->department_id);
        } elseif ($actor->isOfficeLevel()) {
            $staffQuery->where('office_id', $actor->office_id);
        }

        if (! empty($filters['department_id'])) {
            $staffQuery->where('department_id', (int) $filters['department_id']);
        }

        if (! empty($filters['office_id'])) {
            $staffQuery->where('office_id', (int) $filters['office_id']);
        }

        if (! empty($filters['user_id'])) {
            $staffQuery->whereKey((int) $filters['user_id']);
        }

        if (! empty($filters['staff_position_id'])) {
            $staffQuery->where('staff_position_id', (int) $filters['staff_position_id']);
        }

        $staff = $staffQuery->orderBy('name')->get();
        $staffIds = $staff->pluck('id');

        $attendance = Attendance::query()
            ->whereIn('user_id', $staffIds)
            ->whereBetween('attendance_date', [$from->toDateString(), $to->toDateString()])
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->get();

        $attendanceByDate = $attendance->groupBy(fn (Attendance $row) => $row->attendance_date->toDateString());
        $attendanceByUser = $attendance->groupBy('user_id');
        $attendanceByDepartment = $attendance->groupBy('department_id');
        $attendanceByOffice = $attendance->groupBy('office_id');

        $leaves = PermissionRequest::query()
            ->whereIn('user_id', $staffIds)
            ->where('status', PermissionRequest::STATUS_APPROVED)
            ->whereBetween('request_date', [$from->toDateString(), $to->toDateString()])
            ->get();

        $fieldWork = FieldWorkRequest::query()
            ->whereIn('user_id', $staffIds)
            ->where('status', FieldWorkRequest::STATUS_APPROVED)
            ->whereBetween('work_date', [$from->toDateString(), $to->toDateString()])
            ->get();

        $leaveByDate = $leaves->groupBy(fn ($row) => $row->request_date->toDateString());
        $fieldByDate = $fieldWork->groupBy(fn ($row) => $row->work_date->toDateString());

        $workingDays = 0;
        $daily = collect();
        $workingMinutes = (int) $attendance->sum('worked_minutes');
        $presentEmployeeDays = $attendance->whereNotNull('check_in_at')->count();
        $lateEmployeeDays = $attendance->where('status', 'late')->count();
        $checkedOutEmployeeDays = $attendance->whereNotNull('check_out_at')->count();
        $absentEmployeeDays = 0;

        for ($cursor = $from->copy(); $cursor->lte($to); $cursor->addDay()) {
            $date = $cursor->toDateString();
            $isWeekend = $cursor->isWeekend();

            if (! $isWeekend) {
                $workingDays++;
            }

            $rows = $attendanceByDate->get($date, collect());
            $presentIds = $rows->whereNotNull('check_in_at')->pluck('user_id')->unique();
            $leaveIds = $leaveByDate->get($date, collect())->pluck('user_id')->unique();
            $fieldIds = $fieldByDate->get($date, collect())->pluck('user_id')->unique();
            $expected = $isWeekend ? 0 : $staff->count();
            $accounted = $presentIds->merge($leaveIds)->merge($fieldIds)->unique()->count();
            $absent = $expected ? max(0, $expected - $accounted) : 0;
            $absentEmployeeDays += $absent;

            $daily->push([
                'date' => $date,
                'label' => $cursor->format('M d'),
                'is_weekend' => $isWeekend,
                'total' => $expected,
                'present' => $presentIds->count(),
                'late' => $rows->where('status', 'late')->count(),
                'absent' => $absent,
                'on_leave' => $leaveIds->diff($presentIds)->count(),
                'field_work' => $fieldIds->diff($presentIds)->diff($leaveIds)->count(),
                'checked_out' => $rows->whereNotNull('check_out_at')->count(),
                'rate' => $expected ? round($presentIds->count() / $expected * 100) : null,
            ]);
        }

        if ($workingDays === 0) {
            $workingDays = max(1, $days);
        }

        $expectedEmployeeDays = max(1, $staff->count() * $workingDays);

        $byDepartment = $staff->groupBy(fn (User $user) => $user->department_id)->map(function ($members, $departmentId) use ($attendanceByDepartment, $workingDays) {
            $rows = $attendanceByDepartment->get($departmentId, collect());
            $present = $rows->whereNotNull('check_in_at')->count();

            return [
                'id' => $departmentId ?: null,
                'name' => $members->first()->department?->name ?? 'Unassigned',
                'staff' => $members->count(),
                'present' => $present,
                'late' => $rows->where('status', 'late')->count(),
                'hours' => round($rows->sum('worked_minutes') / 60, 1),
                'rate' => $workingDays && $members->count() ? round($present / ($members->count() * $workingDays) * 100) : 0,
            ];
        })->sortByDesc('staff')->values();

        $byOffice = $staff->groupBy(fn (User $user) => $user->office_id)->map(function ($members, $officeId) use ($attendanceByOffice, $workingDays) {
            $rows = $attendanceByOffice->get($officeId, collect());
            $present = $rows->whereNotNull('check_in_at')->count();

            return [
                'id' => $officeId ?: null,
                'name' => $members->first()->office?->name ?? 'Unassigned',
                'staff' => $members->count(),
                'present' => $present,
                'late' => $rows->where('status', 'late')->count(),
                'hours' => round($rows->sum('worked_minutes') / 60, 1),
                'rate' => $workingDays && $members->count() ? round($present / ($members->count() * $workingDays) * 100) : 0,
            ];
        })->sortByDesc('staff')->values();

        $leaveDatesByUser = $leaves->groupBy('user_id')->map(fn ($rows) => $rows->map(fn ($row) => $row->request_date->toDateString())->unique());
        $fieldDatesByUser = $fieldWork->groupBy('user_id')->map(fn ($rows) => $rows->map(fn ($row) => $row->work_date->toDateString())->unique());

        $byStaff = $staff->map(function (User $member) use ($attendanceByUser, $workingDays, $leaveDatesByUser, $fieldDatesByUser) {
            $rows = $attendanceByUser->get($member->id, collect());
            $present = $rows->whereNotNull('check_in_at')->count();
            $awayDates = ($leaveDatesByUser->get($member->id, collect()))
                ->merge($fieldDatesByUser->get($member->id, collect()))->unique()->count();
            $absent = max(0, $workingDays - $present - $awayDates);

            return [
                'id' => $member->id,
                'name' => $member->name,
                'employee_code' => $member->employee_code,
                'avatar_url' => $member->avatarUrl(),
                'department' => $member->department?->name,
                'office' => $member->office?->name,
                'position' => $member->staffPosition?->title,
                'present' => $present,
                'late' => $rows->where('status', 'late')->count(),
                'absent' => $absent,
                'leave_days' => $leaveDatesByUser->get($member->id, collect())->count(),
                'field_days' => $fieldDatesByUser->get($member->id, collect())->count(),
                'hours' => round($rows->sum('worked_minutes') / 60, 1),
                'rate' => $workingDays ? round($present / $workingDays * 100) : 0,
            ];
        })->sortBy('name')->values();

        return [
            'meta' => [
                'date_from' => $from->toDateString(),
                'date_to' => $to->toDateString(),
                'days' => $days,
                'working_days' => $workingDays,
                'generated_at' => now()->toIso8601String(),
                'scope' => $this->scopeLabel($actor),
            ],
            'summary' => [
                'total_staff' => $staff->count(),
                'present' => $presentEmployeeDays,
                'late' => $lateEmployeeDays,
                'absent' => $absentEmployeeDays,
                'on_leave' => $leaves->count(),
                'field_work' => $fieldWork->count(),
                'checked_out' => $checkedOutEmployeeDays,
                'attendance_rate' => round($presentEmployeeDays / $expectedEmployeeDays * 100, 1),
                'late_rate' => $presentEmployeeDays ? round($lateEmployeeDays / $presentEmployeeDays * 100, 1) : 0,
                'total_hours' => round($workingMinutes / 60, 1),
                'average_hours' => $presentEmployeeDays ? round($workingMinutes / 60 / $presentEmployeeDays, 2) : 0,
            ],
            'daily' => $daily,
            'by_department' => $byDepartment,
            'by_office' => $byOffice,
            'by_staff' => $byStaff,
        ];
    }

    public function individualReport(User $actor, User $staff, Carbon $from, Carbon $to): array
    {
        $from = $from->copy()->startOfDay();
        $to = $to->copy()->startOfDay();

        $attendance = Attendance::with(['office'])
            ->where('user_id', $staff->id)
            ->whereBetween('attendance_date', [$from->toDateString(), $to->toDateString()])
            ->orderBy('attendance_date')
            ->get();

        $permissions = PermissionRequest::with('photos')
            ->where('user_id', $staff->id)
            ->whereBetween('request_date', [$from->toDateString(), $to->toDateString()])
            ->orderBy('request_date')
            ->get();

        $fieldWork = FieldWorkRequest::with('photos')
            ->where('user_id', $staff->id)
            ->whereBetween('work_date', [$from->toDateString(), $to->toDateString()])
            ->orderBy('work_date')
            ->get();

        $present = $attendance->whereNotNull('check_in_at')->count();
        $workingDays = 0;
        for ($cursor = $from->copy(); $cursor->lte($to); $cursor->addDay()) {
            if (! $cursor->isWeekend()) {
                $workingDays++;
            }
        }

        return [
            'meta' => [
                'date_from' => $from->toDateString(),
                'date_to' => $to->toDateString(),
                'working_days' => max(1, $workingDays),
                'scope' => $this->scopeLabel($actor),
            ],
            'staff' => [
                'id' => $staff->id,
                'name' => $staff->name,
                'employee_code' => $staff->employee_code,
                'job_title' => $staff->job_title,
                'position' => $staff->staffPosition?->title,
                'email' => $staff->email,
                'department' => $staff->department?->name,
                'office' => $staff->office?->name,
            ],
            'summary' => [
                'present' => $present,
                'late' => $attendance->where('status', 'late')->count(),
                'absent' => max(0, $workingDays - $present - $permissions->where('status', 'approved')->count() - $fieldWork->where('status', 'approved')->count()),
                'permission_requests' => $permissions->count(),
                'approved_permissions' => $permissions->where('status', 'approved')->count(),
                'field_work_requests' => $fieldWork->count(),
                'total_hours' => round($attendance->sum('worked_minutes') / 60, 1),
            ],
            'attendance' => \App\Http\Resources\AttendanceResource::collection($attendance),
            'permission_requests' => \App\Http\Resources\PermissionRequestResource::collection($permissions),
            'field_work' => \App\Http\Resources\FieldWorkRequestResource::collection($fieldWork),
        ];
    }

    private function scopeLabel(User $actor): string
    {
        return match ($actor->level) {
            User::LEVEL_ADMIN => 'All departments',
            User::LEVEL_DEPARTMENT => $actor->department?->name ?? 'Department',
            User::LEVEL_OFFICE => $actor->office?->name ?? 'Office',
            default => 'Personal record',
        };
    }
}
