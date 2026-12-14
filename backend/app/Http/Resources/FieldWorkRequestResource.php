<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FieldWorkRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'department_id' => $this->department_id,
            'office_id' => $this->office_id,
            'title' => $this->title,
            'destination' => $this->destination,
            'work_date' => $this->work_date?->toDateString(),
            'start_time' => $this->start_time,
            'expected_end_time' => $this->expected_end_time,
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
            'photos' => FieldWorkPhotoResource::collection($this->whenLoaded('photos')),
            'approvals' => RequestApprovalResource::collection($this->whenLoaded('approvals')),
            'created_at' => $this->created_at,
        ];
    }
}
