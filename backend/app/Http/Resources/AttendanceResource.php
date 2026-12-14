<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AttendanceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'department_id' => $this->department_id,
            'office_id' => $this->office_id,
            'attendance_date' => $this->attendance_date?->toDateString(),
            'check_in_at' => $this->check_in_at,
            'check_out_at' => $this->check_out_at,
            'check_in_ip' => $this->check_in_ip,
            'check_out_ip' => $this->check_out_ip,
            'check_in_at_2' => $this->check_in_at_2,
            'check_out_at_2' => $this->check_out_at_2,
            'check_in_ip_2' => $this->check_in_ip_2,
            'check_out_ip_2' => $this->check_out_ip_2,
            'status' => $this->status,
            'late_minutes' => $this->late_minutes,
            'worked_minutes' => $this->worked_minutes,
            'worked_hours' => round($this->worked_minutes / 60, 2),
            'notes' => $this->notes,
            'user' => new UserResource($this->whenLoaded('user')),
            'department' => new DepartmentResource($this->whenLoaded('department')),
            'office' => new OfficeResource($this->whenLoaded('office')),
            'locations' => AttendanceLocationResource::collection($this->whenLoaded('locations')),
            'created_at' => $this->created_at,
        ];
    }
}
