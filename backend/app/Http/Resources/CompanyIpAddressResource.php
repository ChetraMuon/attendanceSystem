<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CompanyIpAddressResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'label' => $this->label,
            'ip_address' => $this->ip_address,
            'office_id' => $this->office_id,
            'department_id' => $this->department_id,
            'is_active' => (bool) $this->is_active,
            'notes' => $this->notes,
            'office' => new OfficeResource($this->whenLoaded('office')),
            'department' => new DepartmentResource($this->whenLoaded('department')),
            'created_at' => $this->created_at,
        ];
    }
}
