<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OfficeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'department_id' => $this->department_id,
            'name' => $this->name,
            'code' => $this->code,
            'address' => $this->address,
            'city' => $this->city,
            'phone' => $this->phone,
            'email' => $this->email,
            'work_start_time' => $this->work_start_time,
            'work_end_time' => $this->work_end_time,
            'morning_start_time' => $this->morning_start_time,
            'morning_end_time' => $this->morning_end_time,
            'afternoon_start_time' => $this->afternoon_start_time,
            'afternoon_end_time' => $this->afternoon_end_time,
            'is_active' => (bool) $this->is_active,
            'staff_count' => $this->whenCounted('staff'),
            'department' => new DepartmentResource($this->whenLoaded('department')),
            'company_ip_addresses' => CompanyIpAddressResource::collection($this->whenLoaded('companyIpAddresses')),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
