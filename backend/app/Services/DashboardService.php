<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Department;
use App\Models\FieldWorkRequest;
use App\Models\Office;
use App\Models\PermissionRequest;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class DashboardService
{
    public function for(User $user): array
    {
        return $user->isStaff() ? $this->staffDashboard($user) : $this->managerDashboard($user);
    }

    private function managerDashboard(User $user): array
    {
        $today = now()->toDateString();
        $staffQuery = $this->staffQuery($user);
        $totalStaff = (clone $staffQuery)->count();

        $attendanceQuery = $this->attendanceQuery($user)->where('attendance_date', $today);
        $presentRecords = (clone $attendanceQuery)->whereNotNull('check_in_at')->get();
        $presentIds = $presentRecords->pluck('user_id')->unique();
        $lateCount = $presentRecords->where('status', 'late')->count();
        $checkedOut = $presentRecords->whereNotNull('check_out_at')->count();

        $leaveIds = $this->permissionRequestQuery($user)
            ->where('status', 'approved')
            ->whereDate('request_date', $today)
            ->pluck('user_id')->unique();

        $fieldIds = $this->fieldWorkQuery($user)
            ->where('status', 'approved')
            ->whereDate('work_date', $today)
            ->pluck('user_id')->unique();

        $accountedIds = $presentIds->merge($leaveIds)->merge($fieldIds)->unique();
        $absent = max(0, $totalStaff - $accountedIds->count());
        $onLeave = $leaveIds->diff($presentIds)->count();
        $fieldWork = $fieldIds->diff($presentIds)->diff($leaveIds)->count();
        $present = $presentIds->count();

        $pendingPermissions = $this->permissionRequestQuery($user)->where('status', 'pending')->count();
        $pendingFieldWork = $this->fieldWorkQuery($user)->where('status', 'pending')->count();

        $stats = [];
        $attendanceStats = [
            'total' => $totalStaff,
            'present' => $present,
            'late' => $lateCount,
            'absent' => $absent,
            'on_leave' => $onLeave,
            'field_work' => $fieldWork,
            'checked_out' => $checkedOut,
            'present_percent' => $totalStaff ? round($present / $totalStaff * 100) : 0,
            'late_percent' => $present ? round($lateCount / $present * 100) : 0,
            'absent_percent' => $totalStaff ? round($absent / $totalStaff * 100) : 0,
        ];

        if ($user->isAdmin()) {
            $stats = [
                ['key' => 'departments', 'label' => 'Departments', 'value' => Department::active()->count(), 'icon' => 'building', 'tone' => 'blue'],
                ['key' => 'offices', 'label' => 'Offices', 'value' => Office::active()->count(), 'icon' => 'briefcase', 'tone' => 'cyan'],
                ['key' => 'staff', 'label' => 'Total Staff', 'value' => $totalStaff, 'icon' => 'users', 'tone' => 'violet'],
                ['key' => 'office_users', 'label' => 'Office Users', 'value' => User::active()->where('level', User::LEVEL_OFFICE)->count(), 'icon' => 'user-check', 'tone' => 'emerald'],
                ['key' => 'present', 'label' => 'Present Today', 'value' => $present, 'icon' => 'check-circle', 'tone' => 'green'],
                ['key' => 'pending', 'label' => 'Pending Requests', 'value' => $pendingPermissions + $pendingFieldWork, 'icon' => 'clock', 'tone' => 'amber'],
            ];
        } elseif ($user->isDepartmentLevel()) {
            $stats = [
                ['key' => 'offices', 'label' => 'Offices', 'value' => Office::where('department_id', $user->department_id)->active()->count(), 'icon' => 'briefcase', 'tone' => 'cyan'],
                ['key' => 'office_users', 'label' => 'Office Users', 'value' => User::active()->where('level', User::LEVEL_OFFICE)->where('department_id', $user->department_id)->count(), 'icon' => 'user-check', 'tone' => 'emerald'],
                ['key' => 'staff', 'label' => 'Total Staff', 'value' => $totalStaff, 'icon' => 'users', 'tone' => 'violet'],
                ['key' => 'present', 'label' => 'Present Today', 'value' => $present, 'icon' => 'check-circle', 'tone' => 'green'],
                ['key' => 'pending', 'label' => 'Pending Requests', 'value' => $pendingPermissions, 'icon' => 'clock', 'tone' => 'amber'],
                ['key' => 'field_work', 'label' => 'Field Work Today', 'value' => $fieldWork, 'icon' => 'map-pin', 'tone' => 'blue'],
            ];
        } else {
            $stats = [
                ['key' => 'staff', 'label' => 'Total Staff', 'value' => $totalStaff, 'icon' => 'users', 'tone' => 'violet'],
                ['key' => 'present', 'label' => 'Present Today', 'value' => $present, 'icon' => 'check-circle', 'tone' => 'green'],
                ['key' => 'late', 'label' => 'Late Today', 'value' => $lateCount, 'icon' => 'clock', 'tone' => 'amber'],
                ['key' => 'absent', 'label' => 'Absent Today', 'value' => $absent, 'icon' => 'user-x', 'tone' => 'rose'],
                ['key' => 'pending_permissions', 'label' => 'Permission Requests', 'value' => $pendingPermissions, 'icon' => 'file-text', 'tone' => 'blue'],
                ['key' => 'pending_field', 'label' => 'Field Work Requests', 'value' => $pendingFieldWork, 'icon' => 'map-pin', 'tone' => 'cyan'],
            ];
        }

        $staffUsers = $this->staffQuery($user)
            ->with(['office:id,name', 'department:id,name'])
            ->orderBy('name')
            ->limit(8)
            ->get();

        $todayRecords = $this->attendanceQuery($user)
            ->where('attendance_date', $today)
            ->get()
            ->keyBy('user_id');

        $staffToday = $staffUsers->map(function (User $staff) use ($todayRecords) {
            $record = $todayRecords->get($staff->id);

            return [
                'user_id' => $staff->id,
                'name' => $staff->name,
                'employee_code' => $staff->employee_code,
                'avatar_url' => $staff->avatarUrl(),
                'office' => $staff->office?->name,
                'department' => $staff->department?->name,
                'status' => $record?->status ?? ($record?->check_in_at ? 'present' : 'absent'),
                'check_in_at' => $record?->check_in_at,
                'check_out_at' => $record?->check_out_at,
                'worked_hours' => $record ? round($record->worked_minutes / 60, 2) : 0,
            ];
        })->values();

        $recentAttendance = $this->attendanceQuery($user)
            ->with(['user:id,name,employee_code,avatar_path,level,office_id,department_id', 'user.roles.permissions', 'user.directPermissions', 'office:id,name'])
            ->orderByDesc('check_in_at')
            ->limit(6)
            ->get();

        $recentRequests = $this->permissionRequestQuery($user)
            ->with(['user:id,name,avatar_path,office_id,department_id', 'user.roles.permissions', 'user.directPermissions', 'photos'])
            ->where('status', 'pending')
            ->latest()
            ->limit(5)
            ->get();

        return [
            'role' => $user->level,
            'date' => $today,
            'stats' => $stats,
            'attendance' => $attendanceStats,
            'pending' => [
                'permission_requests' => $pendingPermissions,
                'field_work' => $pendingFieldWork,
            ],
            'charts' => [
                'daily' => $this->dailyChart($user, $totalStaff),
                'monthly' => $this->monthlyChart($user),
                'status_distribution' => [
                    ['key' => 'present', 'label' => 'Present', 'value' => max(0, $present - $lateCount), 'color' => '#0c8442'],
                    ['key' => 'late', 'label' => 'Late', 'value' => $lateCount, 'color' => '#f59e0b'],
                    ['key' => 'absent', 'label' => 'Absent', 'value' => $absent, 'color' => '#e11d48'],
                    ['key' => 'leave', 'label' => 'On leave', 'value' => $onLeave, 'color' => '#8b5cf6'],
                    ['key' => 'field', 'label' => 'Field work', 'value' => $fieldWork, 'color' => '#01a4df'],
                ],
                'departments' => $this->departmentComparison($user, $today),
                'offices' => $this->officeComparison($user, $today),
            ],
            'staff_today' => $staffToday,
            'recent_attendance' => \App\Http\Resources\AttendanceResource::collection($recentAttendance),
            'recent_requests' => \App\Http\Resources\PermissionRequestResource::collection($recentRequests),
        ];
    }

    private function staffDashboard(User $user): array
    {
        $today = now()->toDateString();
        $todayAttendance = Attendance::query()
            ->where('user_id', $user->id)
            ->where('attendance_date', $today)
            ->first();

        $monthStart = now()->startOfMonth()->toDateString();
        $monthEnd = now()->endOfMonth()->toDateString();

        $monthRecords = Attendance::where('user_id', $user->id)
            ->whereBetween('attendance_date', [$monthStart, $monthEnd])
            ->get();

        $present = $monthRecords->whereNotNull('check_in_at')->count();
        $late = $monthRecords->where('status', 'late')->count();
        $workedMinutes = $monthRecords->sum('worked_minutes');

        $pendingPermissions = PermissionRequest::where('user_id', $user->id)->where('status', 'pending')->count();
        $pendingFieldWork = FieldWorkRequest::where('user_id', $user->id)->where('status', 'pending')->count();
        $approvedLeave = PermissionRequest::where('user_id', $user->id)
            ->where('status', 'approved')
            ->whereBetween('request_date', [$monthStart, $monthEnd])
            ->count();

        $stats = [
            ['key' => 'today', 'label' => "Today's Status", 'value' => $todayAttendance ? ucfirst($todayAttendance->status) : 'Not checked in', 'icon' => 'calendar', 'tone' => $todayAttendance ? 'green' : 'slate'],
            ['key' => 'present', 'label' => 'Present This Month', 'value' => $present, 'icon' => 'check-circle', 'tone' => 'blue'],
            ['key' => 'late', 'label' => 'Late This Month', 'value' => $late, 'icon' => 'clock', 'tone' => 'amber'],
            ['key' => 'hours', 'label' => 'Hours Worked', 'value' => round($workedMinutes / 60, 1).'h', 'icon' => 'timer', 'tone' => 'violet'],
            ['key' => 'leave', 'label' => 'Approved Leave', 'value' => $approvedLeave, 'icon' => 'file-text', 'tone' => 'cyan'],
            ['key' => 'pending', 'label' => 'Pending Requests', 'value' => $pendingPermissions + $pendingFieldWork, 'icon' => 'inbox', 'tone' => 'rose'],
        ];

        $recentAttendance = Attendance::query()
            ->where('user_id', $user->id)
            ->orderByDesc('attendance_date')
            ->limit(7)
            ->get();

        $recentRequests = PermissionRequest::with(['user:id,name,avatar_path,office_id,department_id', 'user.roles.permissions', 'photos'])
            ->where('user_id', $user->id)
            ->latest()
            ->limit(5)
            ->get();

        $week = collect();
        for ($i = 6; $i >= 0; $i--) {
            $date = now()->subDays($i);
            $record = $monthRecords->first(fn ($row) => $row->attendance_date->toDateString() === $date->toDateString())
                ?? Attendance::where('user_id', $user->id)->where('attendance_date', $date->toDateString())->first();

            $week->push([
                'date' => $date->toDateString(),
                'label' => $date->format('D'),
                'present' => $record ? 1 : 0,
                'late' => $record?->status === 'late' ? 1 : 0,
                'absent' => $record ? 0 : 1,
            ]);
        }

        $monthly = collect();
        for ($i = 5; $i >= 0; $i--) {
            $start = now()->subMonths($i)->startOfMonth();
            $end = now()->subMonths($i)->endOfMonth();
            $rows = Attendance::where('user_id', $user->id)
                ->whereBetween('attendance_date', [$start->toDateString(), $end->toDateString()])
                ->get();
            $monthly->push([
                'month' => $start->format('Y-m'),
                'label' => $start->format('M'),
                'present' => $rows->whereNotNull('check_in_at')->count(),
                'late' => $rows->where('status', 'late')->count(),
                'absent' => 0,
            ]);
        }

        $presentCount = $todayAttendance ? 1 : 0;

        return [
            'role' => $user->level,
            'date' => $today,
            'stats' => $stats,
            'attendance' => [
                'total' => 1,
                'present' => $presentCount,
                'late' => $todayAttendance?->status === 'late' ? 1 : 0,
                'absent' => $todayAttendance ? 0 : 1,
                'on_leave' => 0,
                'field_work' => 0,
                'checked_out' => $todayAttendance?->check_out_at ? 1 : 0,
                'present_percent' => $presentCount * 100,
                'late_percent' => $todayAttendance?->status === 'late' ? 100 : 0,
                'absent_percent' => $todayAttendance ? 0 : 100,
            ],
            'pending' => [
                'permission_requests' => $pendingPermissions,
                'field_work' => $pendingFieldWork,
            ],
            'charts' => [
                'daily' => $week,
                'monthly' => $monthly,
                'status_distribution' => [],
                'departments' => [],
                'offices' => [],
            ],
            'my_attendance' => $todayAttendance ? new \App\Http\Resources\AttendanceResource($todayAttendance) : null,
            'recent_attendance' => \App\Http\Resources\AttendanceResource::collection($recentAttendance),
            'recent_requests' => \App\Http\Resources\PermissionRequestResource::collection($recentRequests),
            'staff_today' => [],
        ];
    }

    private function dailyChart(User $user, int $total): Collection
    {
        $result = collect();
        for ($i = 6; $i >= 0; $i--) {
            $date = now()->subDays($i)->toDateString();
            $query = $this->attendanceQuery($user)->where('attendance_date', $date)->whereNotNull('check_in_at');
            $present = (clone $query)->count();
            $late = (clone $query)->where('status', 'late')->count();
            $result->push([
                'date' => $date,
                'label' => Carbon::parse($date)->format('D'),
                'present' => max(0, $present - $late),
                'late' => $late,
                'absent' => max(0, $total - $present),
            ]);
        }

        return $result;
    }

    private function monthlyChart(User $user): Collection
    {
        $result = collect();
        for ($i = 5; $i >= 0; $i--) {
            $start = now()->subMonths($i)->startOfMonth();
            $end = now()->subMonths($i)->endOfMonth();
            $rows = $this->attendanceQuery($user)
                ->whereBetween('attendance_date', [$start->toDateString(), $end->toDateString()])
                ->get();
            $present = $rows->whereNotNull('check_in_at')->count();
            $late = $rows->where('status', 'late')->count();
            $result->push([
                'month' => $start->format('Y-m'),
                'label' => $start->format('M'),
                'present' => max(0, $present - $late),
                'late' => $late,
                'absent' => 0,
            ]);
        }

        return $result;
    }

    private function departmentComparison(User $user, string $today): Collection
    {
        if (! $user->isAdmin() && ! $user->isDepartmentLevel()) {
            return collect();
        }

        $departments = Department::query()
            ->when($user->isDepartmentLevel(), fn ($q) => $q->whereKey($user->department_id))
            ->active()
            ->get();

        return $departments->map(function (Department $department) use ($today) {
            $total = User::active()->where('level', User::LEVEL_STAFF)->where('department_id', $department->id)->count();
            $present = Attendance::where('department_id', $department->id)
                ->where('attendance_date', $today)
                ->whereNotNull('check_in_at')
                ->count();

            return [
                'id' => $department->id,
                'name' => $department->name,
                'total' => $total,
                'present' => $present,
                'percent' => $total ? round($present / $total * 100) : 0,
            ];
        })->values();
    }

    private function officeComparison(User $user, string $today): Collection
    {
        $offices = Office::query()
            ->when($user->isDepartmentLevel(), fn ($q) => $q->where('department_id', $user->department_id))
            ->when($user->isOfficeLevel(), fn ($q) => $q->whereKey($user->office_id))
            ->active()
            ->get();

        return $offices->map(function (Office $office) use ($today) {
            $total = User::active()->where('level', User::LEVEL_STAFF)->where('office_id', $office->id)->count();
            $present = Attendance::where('office_id', $office->id)
                ->where('attendance_date', $today)
                ->whereNotNull('check_in_at')
                ->count();

            return [
                'id' => $office->id,
                'name' => $office->name,
                'total' => $total,
                'present' => $present,
                'percent' => $total ? round($present / $total * 100) : 0,
            ];
        })->values();
    }

    private function staffQuery(User $user)
    {
        $query = User::query()->active()->where('level', User::LEVEL_STAFF);

        if ($user->isDepartmentLevel()) {
            $query->where('department_id', $user->department_id);
        } elseif ($user->isOfficeLevel()) {
            $query->where('office_id', $user->office_id);
        }

        return $query;
    }

    private function attendanceQuery(User $user)
    {
        $query = Attendance::query();

        if ($user->isDepartmentLevel()) {
            $query->where('department_id', $user->department_id);
        } elseif ($user->isOfficeLevel()) {
            $query->where('office_id', $user->office_id);
        } elseif ($user->isStaff()) {
            $query->where('user_id', $user->id);
        }

        return $query;
    }

    private function permissionRequestQuery(User $user)
    {
        return PermissionRequest::query()->forScope($user);
    }

    private function fieldWorkQuery(User $user)
    {
        return FieldWorkRequest::query()->forScope($user);
    }
}
