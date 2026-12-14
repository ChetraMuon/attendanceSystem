<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PermissionRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'department_id' => $this->department_id,
            'office_id' => $this->office_id,
            'type' => $this->type,
            'request_date' => $this->request_date?->toDateString(),
            'start_time' => $this->start_time,
            'end_time' => $this->end_time,
            'reason' => $this->reason,
            'description' => $this->description,
            'status' => $this->status,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'accuracy' => $this->accuracy,
            'location_address' => $this->location_address,
            'submitted_at' => $this->submitted_at,
            'reviewed_at' => $this->reviewed_at,
            'review_comment' => $this->review_comment,
            'user' => new UserResource($this->whenLoaded('user')),
            'reviewer' => new UserResource($this->whenLoaded('reviewer')),
            'department' => new DepartmentResource($this->whenLoaded('department')),
            'office' => new OfficeResource($this->whenLoaded('office')),
            'photos' => PermissionPhotoResource::collection($this->whenLoaded('photos')),
            'approvals' => RequestApprovalResource::collection($this->whenLoaded('approvals')),
            'created_at' => $this->created_at,
        ];
    }
}
