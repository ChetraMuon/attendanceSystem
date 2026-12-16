<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'username' => $this->username,
            'level' => $this->level,
            'employee_code' => $this->employee_code,
            'job_title' => $this->job_title,
            'phone' => $this->phone,
            'avatar_url' => $this->avatarUrl(),
            'is_active' => (bool) $this->is_active,
            'department_id' => $this->department_id,
            'office_id' => $this->office_id,
            'staff_position_id' => $this->staff_position_id,
            'staff_position' => $this->whenLoaded('staffPosition', fn () => $this->staffPosition
                ? $this->staffPosition->only(['id', 'title'])
                : null),
            'last_login_at' => $this->last_login_at,
            'created_at' => $this->created_at,
            'deleted_at' => $this->deleted_at,
            'department' => new DepartmentResource($this->whenLoaded('department')),
            'office' => new OfficeResource($this->whenLoaded('office')),
            'staff_profile' => new StaffProfileResource($this->whenLoaded('staffProfile')),
            'roles' => RoleResource::collection($this->whenLoaded('roles')),
            'role_names' => $this->whenLoaded('roles', fn () => $this->roles->pluck('name')->values()),
            'permissions' => $this->permissionSlugs()->values(),
            'today_attendance' => new AttendanceResource($this->whenLoaded('todayAttendance')),
            'attendance_count' => $this->whenCounted('attendances'),
        ];
    }
}
