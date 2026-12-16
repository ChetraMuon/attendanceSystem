<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ManagesUserAccounts;
use App\Models\Department;
use App\Models\AssignmentTitle;
use App\Models\FieldWorkRequest;
use App\Models\Office;
use App\Models\Permission;
use App\Models\Role;
use App\Models\StaffPosition;
use App\Models\User;
use App\Services\IpAuthorizationService;
use Illuminate\Http\Request;

class ReferenceDataController extends Controller
{
    use ManagesUserAccounts;

    public function index(Request $request, IpAuthorizationService $ipService)
    {
        $actor = $request->user();

        $departments = Department::active()
            ->when($actor->isDepartmentLevel() || $actor->isOfficeLevel() || $actor->isStaff(), fn ($q) => $q->whereKey($actor->department_id))
            ->orderBy('name')
            ->get(['id', 'name', 'code']);

        $offices = Office::active()
            ->with('department:id,name')
            ->when($actor->isDepartmentLevel(), fn ($q) => $q->where('department_id', $actor->department_id))
            ->when($actor->isOfficeLevel() || $actor->isStaff(), fn ($q) => $q->whereKey($actor->office_id))
            ->orderBy('name')
            ->get(['id', 'name', 'code', 'department_id']);

        $staff = User::where('level', User::LEVEL_STAFF)
            ->active()
            ->when($actor->isDepartmentLevel(), fn ($q) => $q->where('department_id', $actor->department_id))
            ->when($actor->isOfficeLevel(), fn ($q) => $q->where('office_id', $actor->office_id))
            ->when($actor->isStaff(), fn ($q) => $q->whereKey($actor->id))
            ->orderBy('name')
            ->limit(500)
            ->get(['id', 'name', 'employee_code', 'office_id', 'department_id', 'staff_position_id']);

        $assignmentTitles = AssignmentTitle::query()
            ->where('is_active', true)
            ->when(! $actor->isAdmin(), fn ($q) => $q->where('department_id', $actor->department_id))
            ->orderBy('title')
            ->get(['id', 'department_id', 'title']);

        $staffPositions = StaffPosition::query()
            ->where('is_active', true)
            ->when(! $actor->isAdmin(), fn ($q) => $q->where('department_id', $actor->department_id))
            ->orderBy('title')
            ->get(['id', 'department_id', 'title']);

        $roleLevels = $actor->isAdmin()
            ? [User::LEVEL_DEPARTMENT, User::LEVEL_OFFICE, User::LEVEL_STAFF]
            : ($actor->isDepartmentLevel()
                ? [User::LEVEL_OFFICE, User::LEVEL_STAFF]
                : ($actor->isOfficeLevel() ? [User::LEVEL_STAFF] : []));

        if ($actor->isAdmin()) {
            $roles = Role::query()->with('permissions')->whereIn('level', $roleLevels)->orderBy('name')->get();
        } else {
            $roles = collect();
            foreach ($roleLevels as $level) {
                $roles = $roles->merge($this->assignableRoles($actor, $level, $actor->department_id));
            }
        }

        $assignablePermissions = $actor->isAdmin()
            ? Permission::orderBy('group')->get()
            : Permission::whereIn('slug', $actor->permissionSlugs())->orderBy('group')->get();

        $clientIp = (string) $request->ip();
        $rule = $ipService->matchedRule($actor, $clientIp);
        $fieldWorkIpExemption = $actor->isStaff()
            && ! $rule
            && FieldWorkRequest::query()
                ->approvedDepartmentAssignmentForAttendance($actor, now()->toDateString())
                ->exists();

        return $this->success([
            'departments' => $departments,
            'offices' => $offices,
            'staff' => $staff,
            'assignment_titles' => $assignmentTitles,
            'staff_positions' => $staffPositions,
            'roles' => $roles->unique('id')->map(fn ($role) => [
                'id' => $role->id,
                'name' => $role->name,
                'slug' => $role->slug,
                'level' => $role->level,
                'department_id' => $role->department_id,
                'permissions' => $role->permissions->pluck('slug')->values(),
            ])->values(),
            'permissions' => $assignablePermissions->map(fn ($permission) => [
                'slug' => $permission->slug,
                'name' => $permission->name,
                'group' => $permission->group,
            ])->values(),
            'request_types' => [
                ['value' => 'personal', 'label' => 'Personal'],
                ['value' => 'sick', 'label' => 'Sick leave'],
                ['value' => 'emergency', 'label' => 'Emergency'],
                ['value' => 'vacation', 'label' => 'Vacation'],
                ['value' => 'other', 'label' => 'Other'],
            ],
            'statuses' => [
                ['value' => 'pending', 'label' => 'Pending'],
                ['value' => 'approved', 'label' => 'Approved'],
                ['value' => 'rejected', 'label' => 'Rejected'],
            ],
            'client_ip' => $clientIp,
            'ip_authorized' => $rule !== null,
            'ip_rule' => $rule?->label,
            'attendance_allowed' => $rule !== null || $fieldWorkIpExemption,
            'field_work_ip_exemption' => $fieldWorkIpExemption,
            'today' => now()->toDateString(),
            'timezone' => config('app.timezone'),
        ]);
    }
}
