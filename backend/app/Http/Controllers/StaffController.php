<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ManagesUserAccounts;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Http\Resources\AttendanceResource;
use App\Http\Resources\UserResource;
use App\Models\Attendance;
use App\Models\StaffProfile;
use App\Models\StaffPosition;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StaffController extends Controller
{
    use ManagesUserAccounts;

    public function index(Request $request)
    {
        $actor = $request->user();
        $perPage = min(max((int) $request->integer('per_page', 15), 1), 100);

        $query = User::query()
            ->where('level', User::LEVEL_STAFF)
            ->with([
                'department:id,name,code', 'office:id,name,code,department_id',
                'staffPosition:id,department_id,title', 'roles.permissions', 'directPermissions', 'staffProfile', 'todayAttendance',
            ])
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('employee_code', 'like', "%{$search}%"));
            })
            ->when($request->filled('office_id'), fn ($q) => $q->where('office_id', $request->integer('office_id')))
            ->when($request->filled('department_id'), fn ($q) => $q->where('department_id', $request->integer('department_id')))
            ->when($request->filled('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')));

        if ($actor->isDepartmentLevel()) {
            $query->where('department_id', $actor->department_id);
        } elseif ($actor->isOfficeLevel()) {
            $query->where('office_id', $actor->office_id);
        }

        $staff = $query->orderBy('name')->paginate($perPage);

        return $this->paginated($staff, 'Staff loaded.', fn (User $user) => new UserResource($user));
    }

    public function store(StoreUserRequest $request)
    {
        $actor = $request->user();
        $data = $request->validated();
        $organization = $this->resolveOrganization($actor, User::LEVEL_STAFF, $data);
        $this->validateStaffPosition($data['staff_position_id'] ?? null, $organization['department_id']);
        $roles = $this->validatedRoles($actor, $data['role_ids'], User::LEVEL_STAFF, $organization['department_id']);
        $extraPermissions = $this->validatedExtraPermissions($actor, $data['permissions'] ?? []);

        $employeeCode = $data['employee_code'] ?? $this->generateEmployeeCode('STF');

        $userData = Arr::only($data, ['name', 'email', 'password', 'phone', 'job_title', 'is_active', 'staff_position_id']);
        $userData['username'] = $data['username'] ?? $this->generateUsername($data['name'], $data['email']);
        $userData['level'] = User::LEVEL_STAFF;
        $userData['department_id'] = $organization['department_id'];
        $userData['office_id'] = $organization['office_id'];
        $userData['employee_code'] = $employeeCode;
        $userData['is_active'] = $data['is_active'] ?? true;

        $profileData = [
            'employee_code' => $employeeCode,
            'designation' => $data['designation'] ?? $data['job_title'] ?? null,
            'date_of_birth' => $data['date_of_birth'] ?? null,
            'gender' => $data['gender'] ?? null,
            'address' => $data['address'] ?? null,
            'city' => $data['city'] ?? null,
            'emergency_contact_name' => $data['emergency_contact_name'] ?? null,
            'emergency_contact_phone' => $data['emergency_contact_phone'] ?? null,
            'join_date' => $data['join_date'] ?? now()->toDateString(),
        ];

        $user = DB::transaction(function () use ($userData, $profileData, $roles, $extraPermissions) {
            $user = User::create($userData);
            $user->staffProfile()->create($profileData);
            $this->syncAccess($user, $roles, $extraPermissions);

            return $user;
        });

        ActivityLogger::log('staff.created', 'Created staff account '.$user->name, $user);

        return $this->success(
            new UserResource($user->fresh()->load(['department', 'office', 'staffPosition', 'roles.permissions', 'directPermissions', 'staffProfile', 'todayAttendance'])),
            'Staff account created successfully.',
            null,
            201
        );
    }

    public function show(Request $request, User $user)
    {
        abort_unless($user->level === User::LEVEL_STAFF, 404);
        $this->authorize('view', $user);

        $user->load(['department', 'office', 'staffPosition', 'roles.permissions', 'directPermissions', 'staffProfile'])
            ->loadCount('attendances');

        $monthRecords = Attendance::where('user_id', $user->id)
            ->whereBetween('attendance_date', [now()->startOfMonth()->toDateString(), now()->endOfMonth()->toDateString()])
            ->get();

        $summary = [
            'present_this_month' => $monthRecords->whereNotNull('check_in_at')->count(),
            'late_this_month' => $monthRecords->where('status', 'late')->count(),
            'hours_this_month' => round($monthRecords->sum('worked_minutes') / 60, 1),
            'last_attendance' => new AttendanceResource($user->attendances()->latest('attendance_date')->first()),
        ];

        return $this->success([
            'user' => new UserResource($user),
            'summary' => $summary,
            'recent_attendance' => AttendanceResource::collection(
                Attendance::where('user_id', $user->id)->latest('attendance_date')->limit(10)->get()
            ),
        ]);
    }

    public function update(UpdateUserRequest $request, User $user)
    {
        abort_unless($user->level === User::LEVEL_STAFF, 404);
        $this->authorize('update', $user);

        $actor = $request->user();
        $data = $request->validated();

        $orgSource = array_merge([
            'department_id' => $user->department_id,
            'office_id' => $user->office_id,
        ], Arr::only($data, ['department_id', 'office_id']));

        $organization = $this->resolveOrganization($actor, User::LEVEL_STAFF, $orgSource);
        $positionId = array_key_exists('staff_position_id', $data)
            ? $data['staff_position_id']
            : $user->staff_position_id;
        $this->validateStaffPosition($positionId, $organization['department_id']);

        $roles = array_key_exists('role_ids', $data)
            ? $this->validatedRoles($actor, $data['role_ids'], User::LEVEL_STAFF, $organization['department_id'])
            : null;

        $extraPermissions = array_key_exists('permissions', $data)
            ? $this->validatedExtraPermissions($actor, $data['permissions'])
            : null;

        $userData = Arr::only($data, ['name', 'email', 'phone', 'job_title', 'employee_code', 'is_active', 'staff_position_id']);
        $userData['username'] = $data['username'] ?? $user->username;
        $userData['department_id'] = $organization['department_id'];
        $userData['office_id'] = $organization['office_id'];

        if (! empty($data['password'])) {
            $userData['password'] = $data['password'];
        }

        $profileData = Arr::only($data, [
            'designation', 'date_of_birth', 'gender', 'address', 'city',
            'emergency_contact_name', 'emergency_contact_phone', 'join_date',
        ]);

        if (isset($userData['employee_code']) && $userData['employee_code']) {
            $profileData['employee_code'] = $userData['employee_code'];
        }

        DB::transaction(function () use ($user, $userData, $profileData, $roles, $extraPermissions) {
            $user->update($userData);
            $user->staffProfile()->updateOrCreate(['user_id' => $user->id], $profileData + [
                'employee_code' => $user->employee_code ?: $this->generateEmployeeCode('STF'),
            ]);

            if ($roles !== null) {
                $user->roles()->sync($roles->pluck('id')->all());
            }

            if ($extraPermissions !== null) {
                $sync = $extraPermissions->mapWithKeys(fn ($permission) => [$permission->id => ['granted' => true]])->all();
                $user->directPermissions()->sync($sync);
            }

            if (isset($userData['is_active']) && $userData['is_active'] === false) {
                $user->tokens()->delete();
            }
        });

        $user->unsetRelation('roles')->unsetRelation('directPermissions');
        $user->refresh()->load(['department', 'office', 'staffPosition', 'roles.permissions', 'directPermissions', 'staffProfile', 'todayAttendance']);

        ActivityLogger::log('staff.updated', 'Updated staff account '.$user->name, $user);

        return $this->success(new UserResource($user), 'Staff member updated successfully.');
    }

    public function destroy(Request $request, User $user)
    {
        abort_unless($user->level === User::LEVEL_STAFF, 404);
        $this->authorize('delete', $user);

        $name = $user->name;
        DB::transaction(function () use ($user) {
            $user->forceFill(['is_active' => false])->save();
            $user->tokens()->delete();
            $user->delete();
        });

        ActivityLogger::log('staff.deleted', 'Deleted staff account '.$name, $user);

        return $this->success(null, 'Staff member deleted successfully.');
    }

    public function resetPassword(Request $request, User $user)
    {
        abort_unless($user->level === User::LEVEL_STAFF, 404);
        $this->authorize('update', $user);

        $password = Str::password(12, symbols: false);
        $user->forceFill(['password' => $password])->save();
        $user->tokens()->delete();

        ActivityLogger::log('staff.password_reset', 'Reset password for '.$user->name, $user);

        return $this->success([
            'temporary_password' => $password,
        ], 'Password reset successfully. Share the temporary password securely.');
    }

    public function toggleActive(Request $request, User $user)
    {
        abort_unless($user->level === User::LEVEL_STAFF, 404);
        $this->authorize('update', $user);

        $user->forceFill(['is_active' => ! $user->is_active])->save();

        if (! $user->is_active) {
            $user->tokens()->delete();
        }

        ActivityLogger::log($user->is_active ? 'staff.activated' : 'staff.deactivated', ($user->is_active ? 'Activated ' : 'Deactivated ').$user->name, $user);

        return $this->success(
            new UserResource($user->load(['department', 'office', 'staffPosition', 'roles.permissions', 'directPermissions', 'staffProfile', 'todayAttendance'])),
            $user->is_active ? 'Staff account activated.' : 'Staff account deactivated.'
        );
    }

    private function validateStaffPosition(?int $positionId, ?int $departmentId): void
    {
        if ($positionId === null) {
            return;
        }

        if (! $departmentId || ! StaffPosition::query()
            ->whereKey($positionId)
            ->where('department_id', $departmentId)
            ->where('is_active', true)
            ->exists()) {
            throw ValidationException::withMessages([
                'staff_position_id' => 'The selected position is not available in this department.',
            ]);
        }
    }
}
