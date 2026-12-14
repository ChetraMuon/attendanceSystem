<?php

namespace App\Http\Controllers;

use App\Http\Requests\AttendanceCheckInRequest;
use App\Http\Requests\AttendanceCheckOutRequest;
use App\Http\Resources\AttendanceResource;
use App\Models\Attendance;
use App\Models\AttendanceLocation;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\IpAuthorizationService;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class AttendanceController extends Controller
{
    public function __construct(private readonly IpAuthorizationService $ipService)
    {
    }

    public function status(Request $request)
    {
        $user = $request->user();
        $today = now()->toDateString();
        $attendance = Attendance::with(['locations', 'office'])
            ->where('user_id', $user->id)
            ->where('attendance_date', $today)
            ->first();

        $clientIp = (string) $request->ip();
        $rule = $this->ipService->matchedRule($user, $clientIp);
        $hasCheckedIn = (bool) $attendance?->check_in_at;
        $hasCheckedOut = (bool) $attendance?->check_out_at;
        $hasCheckedIn2 = (bool) $attendance?->check_in_at_2;
        $hasCheckedOut2 = (bool) $attendance?->check_out_at_2;

        return $this->success([
            'date' => $today,
            'server_time' => now()->toIso8601String(),
            'attendance' => $attendance ? new AttendanceResource($attendance) : null,
            'client_ip' => $clientIp,
            'ip_authorized' => $rule !== null,
            'ip_rule' => $rule?->label,
            'can_check_in' => ! $hasCheckedIn || ($hasCheckedOut && ! $hasCheckedIn2),
            'can_check_out' => ($hasCheckedIn && ! $hasCheckedOut) || ($hasCheckedIn2 && ! $hasCheckedOut2),
            'work_start_time' => $user->office?->work_start_time,
            'work_end_time' => $user->office?->work_end_time,
            'grace_minutes' => (int) config('attendance.grace_minutes', 10),
        ]);
    }

    public function checkIn(AttendanceCheckInRequest $request)
    {
        $user = $request->user();

        if (! $user->isStaff()) {
            return $this->error('Attendance check-in is available to staff accounts only.', 403);
        }

        if (! $user->office_id || ! $user->office()->where('is_active', true)->exists()) {
            return $this->error('Your account is not assigned to an active office. Contact your administrator.', 422);
        }

        $today = now()->toDateString();
        $existing = Attendance::where('user_id', $user->id)->where('attendance_date', $today)->first();

        if (! $existing?->check_in_at) {
            $checkInNumber = 1;
        } elseif ($existing->check_out_at && ! $existing->check_in_at_2) {
            $checkInNumber = 2;
        } else {
            return $this->error('You have completed both check-in sessions for today.', 409, null, new AttendanceResource($existing->load('locations')));
        }

        $clientIp = (string) $request->ip();
        $rule = $this->ipService->matchedRule($user, $clientIp);

        if (! $rule) {
            ActivityLogger::log('attendance.ip_rejected', 'Rejected check-in from unauthorized IP '.$clientIp, $user, [
                'client_ip' => $clientIp,
                'office_id' => $user->office_id,
            ]);

            return $this->error(
                'Check-in rejected: your connection is not from an authorized company network. Connect to the office network or contact your administrator.',
                403,
                null,
                ['client_ip' => $clientIp, 'ip_authorized' => false]
            );
        }

        $user->loadMissing('office');
        $office = $user->office;
        $graceMinutes = (int) config('attendance.grace_minutes', 10);
        $start = Carbon::parse($today.' '.($office?->work_start_time ?: '08:00:00'));
        $allowedUntil = $start->copy()->addMinutes($graceMinutes);
        $now = now();
        $lateMinutes = $now->greaterThan($allowedUntil) ? (int) $allowedUntil->diffInMinutes($now) : 0;

        try {
            $attendance = DB::transaction(function () use ($request, $user, $today, $now, $lateMinutes, $clientIp, $rule, $office, $existing, $checkInNumber) {
                if ($checkInNumber === 1) {
                    $attendance = Attendance::create([
                        'user_id' => $user->id,
                        'department_id' => $user->department_id,
                        'office_id' => $user->office_id,
                        'attendance_date' => $today,
                        'check_in_at' => $now,
                        'check_in_ip' => $clientIp,
                        'status' => $lateMinutes > 0 ? 'late' : 'present',
                        'late_minutes' => $lateMinutes,
                        'notes' => $request->input('notes'),
                    ]);
                    $locationType = 'check_in';
                } else {
                    $attendance = $existing;
                    $attendance->update([
                        'check_in_at_2' => $now,
                        'check_in_ip_2' => $clientIp,
                        'notes' => $request->input('notes') ?: $attendance->notes,
                    ]);
                    $locationType = 'check_in_2';
                }

                AttendanceLocation::create([
                    'attendance_id' => $attendance->id,
                    'type' => $locationType,
                    'ip_address' => $clientIp,
                    'latitude' => $request->input('latitude'),
                    'longitude' => $request->input('longitude'),
                    'accuracy' => $request->input('accuracy'),
                    'address' => $request->input('address'),
                ]);

                return $attendance;
            });
        } catch (QueryException $exception) {
            if ((string) $exception->getCode() === '23000') {
                return $this->error('You have already completed this check-in.', 409);
            }

            throw $exception;
        }

        ActivityLogger::log('attendance.check_in', $user->name.' checked in', $attendance, [
            'ip' => $clientIp,
            'ip_rule' => $rule->label,
            'late_minutes' => $lateMinutes,
            'latitude' => $request->input('latitude'),
            'longitude' => $request->input('longitude'),
        ]);

        return $this->success(
            new AttendanceResource($attendance->load(['locations', 'office'])),
            $lateMinutes > 0
                ? "Checked in successfully. You are {$lateMinutes} minute(s) late."
                : 'Checked in successfully.',
            null,
            201
        );
    }

    public function checkOut(AttendanceCheckOutRequest $request)
    {
        $user = $request->user();

        if (! $user->isStaff()) {
            return $this->error('Attendance check-out is available to staff accounts only.', 403);
        }

        $today = now()->toDateString();
        $attendance = Attendance::where('user_id', $user->id)->where('attendance_date', $today)->first();

        if (! $attendance || ! $attendance->check_in_at) {
            return $this->error('You must check in before you can check out.', 422);
        }

        if (! $attendance->check_out_at) {
            $checkOutNumber = 1;
        } elseif ($attendance->check_in_at_2 && ! $attendance->check_out_at_2) {
            $checkOutNumber = 2;
        } else {
            return $this->error('You have completed both check-out sessions for today.', 409, null, new AttendanceResource($attendance->load('locations')));
        }

        $clientIp = (string) $request->ip();
        $rule = $this->ipService->matchedRule($user, $clientIp);

        if (! $rule) {
            ActivityLogger::log('attendance.ip_rejected', 'Rejected check-out from unauthorized IP '.$clientIp, $user, [
                'client_ip' => $clientIp,
            ]);

            return $this->error(
                'Check-out rejected: your connection is not from an authorized company network.',
                403,
                null,
                ['client_ip' => $clientIp, 'ip_authorized' => false]
            );
        }

        $now = now();
        if ($checkOutNumber === 1) {
            $segmentMinutes = max(0, (int) $attendance->check_in_at->diffInMinutes($now));
        } else {
            $segmentMinutes = max(0, (int) $attendance->check_in_at_2->diffInMinutes($now));
        }

        DB::transaction(function () use ($attendance, $now, $segmentMinutes, $clientIp, $request, $checkOutNumber) {
            if ($checkOutNumber === 1) {
                $attendance->update([
                    'check_out_at' => $now,
                    'check_out_ip' => $clientIp,
                    'worked_minutes' => $segmentMinutes,
                    'notes' => $request->input('notes') ?: $attendance->notes,
                ]);
                $locationType = 'check_out';
            } else {
                $firstSegmentMinutes = $attendance->check_out_at
                    ? max(0, (int) $attendance->check_in_at->diffInMinutes($attendance->check_out_at))
                    : 0;
                $workedMinutes = $firstSegmentMinutes + $segmentMinutes;
                $attendance->update([
                    'check_out_at_2' => $now,
                    'check_out_ip_2' => $clientIp,
                    'worked_minutes' => $workedMinutes,
                    'notes' => $request->input('notes') ?: $attendance->notes,
                ]);
                $locationType = 'check_out_2';
            }

            AttendanceLocation::updateOrCreate(
                ['attendance_id' => $attendance->id, 'type' => $locationType],
                [
                    'ip_address' => $clientIp,
                    'latitude' => $request->input('latitude'),
                    'longitude' => $request->input('longitude'),
                    'accuracy' => $request->input('accuracy'),
                    'address' => $request->input('address'),
                ]
            );
        });

        ActivityLogger::log('attendance.check_out', $user->name.' checked out', $attendance, [
            'ip' => $clientIp,
            'session' => $checkOutNumber,
            'worked_minutes' => $attendance->fresh()->worked_minutes,
        ]);

        return $this->success(
            new AttendanceResource($attendance->fresh()->load(['locations', 'office'])),
            'Checked out '.$checkOutNumber.' successfully. Total working time: '.round($attendance->fresh()->worked_minutes / 60, 2).' hour(s).'
        );
    }

    public function history(Request $request)
    {
        $actor = $request->user();
        $perPage = min(max((int) $request->integer('per_page', 20), 1), 100);

        $query = Attendance::query()
            ->with(['user:id,name,employee_code,office_id,department_id', 'user.roles.permissions', 'user.directPermissions', 'office:id,name', 'locations'])
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')->toString()))
            ->when($request->filled('date_from'), fn ($q) => $q->whereDate('attendance_date', '>=', $request->date('date_from')->toDateString()))
            ->when($request->filled('date_to'), fn ($q) => $q->whereDate('attendance_date', '<=', $request->date('date_to')->toDateString()))
            ->when($request->filled('user_id'), fn ($q) => $q->where('user_id', $request->integer('user_id')))
            ->when($request->filled('office_id'), fn ($q) => $q->where('office_id', $request->integer('office_id')))
            ->when($request->filled('department_id'), fn ($q) => $q->where('department_id', $request->integer('department_id')))
            ->when($request->filled('month'), function ($q) use ($request) {
                $month = Carbon::parse($request->string('month')->toString().'-01');
                $q->whereBetween('attendance_date', [$month->startOfMonth()->toDateString(), $month->endOfMonth()->toDateString()]);
            });

        if ($actor->isStaff()) {
            $query->where('user_id', $actor->id);
        } elseif ($actor->isDepartmentLevel()) {
            $query->where('department_id', $actor->department_id);
        } elseif ($actor->isOfficeLevel()) {
            $query->where('office_id', $actor->office_id);
        }

        $records = $query->orderByDesc('attendance_date')->orderByDesc('check_in_at')->paginate($perPage);

        return $this->paginated($records, 'Attendance history loaded.', fn (Attendance $attendance) => new AttendanceResource($attendance));
    }

    public function today(Request $request)
    {
        $actor = $request->user();
        $date = $request->filled('date') ? Carbon::parse($request->date('date'))->toDateString() : now()->toDateString();
        $perPage = min(max((int) $request->integer('per_page', 20), 1), 100);

        if ($actor->isStaff()) {
            $attendance = Attendance::with(['locations', 'office'])
                ->where('user_id', $actor->id)
                ->where('attendance_date', $date)
                ->first();

            return $this->success([
                'date' => $date,
                'records' => $attendance ? [new AttendanceResource($attendance)] : [],
                'summary' => $this->summaryForDate($actor, $date),
            ]);
        }

        $staffQuery = User::query()
            ->where('level', User::LEVEL_STAFF)
            ->active()
            ->with(['office:id,name', 'department:id,name'])
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('employee_code', 'like', "%{$search}%"));
            })
            ->when($request->filled('office_id'), fn ($q) => $q->where('office_id', $request->integer('office_id')));

        if ($actor->isDepartmentLevel()) {
            $staffQuery->where('department_id', $actor->department_id);
        } elseif ($actor->isOfficeLevel()) {
            $staffQuery->where('office_id', $actor->office_id);
        }

        $staff = $staffQuery->orderBy('name')->paginate($perPage);

        $records = Attendance::with('locations')
            ->whereIn('user_id', collect($staff->items())->pluck('id'))
            ->where('attendance_date', $date)
            ->get()
            ->keyBy('user_id');

        $items = collect($staff->items())->map(function (User $user) use ($records, $date) {
            $record = $records->get($user->id);

            return [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'employee_code' => $user->employee_code,
                    'office' => $user->office?->name,
                    'department' => $user->department?->name,
                ],
                'attendance' => $record ? new AttendanceResource($record) : null,
                'status' => $record?->status ?? 'absent',
                'date' => $date,
            ];
        })->values();

        return $this->success(['date' => $date, 'records' => $items, 'summary' => $this->summaryForDate($actor, $date)], 'Attendance for the selected date loaded.', [
            'current_page' => $staff->currentPage(),
            'last_page' => $staff->lastPage(),
            'per_page' => $staff->perPage(),
            'total' => $staff->total(),
            'from' => $staff->firstItem(),
            'to' => $staff->lastItem(),
        ]);
    }

    private function summaryForDate(User $actor, string $date): array
    {
        $scope = fn ($query) => match ($actor->level) {
            User::LEVEL_ADMIN => $query,
            User::LEVEL_DEPARTMENT => $query->where('department_id', $actor->department_id),
            User::LEVEL_OFFICE => $query->where('office_id', $actor->office_id),
            default => $query->where('user_id', $actor->id),
        };

        $totalQuery = User::query()->where('level', User::LEVEL_STAFF)->active();
        if ($actor->isDepartmentLevel()) {
            $totalQuery->where('department_id', $actor->department_id);
        } elseif ($actor->isOfficeLevel()) {
            $totalQuery->where('office_id', $actor->office_id);
        }

        $records = $scope(Attendance::query()->where('attendance_date', $date))->get();
        $present = $records->whereNotNull('check_in_at')->count();

        return [
            'total' => $actor->isStaff() ? 1 : $totalQuery->count(),
            'present' => $present,
            'late' => $records->where('status', 'late')->count(),
            'checked_out' => $records->whereNotNull('check_out_at')->count(),
            'absent' => $actor->isStaff() ? ($present ? 0 : 1) : max(0, $totalQuery->count() - $present),
        ];
    }
}
