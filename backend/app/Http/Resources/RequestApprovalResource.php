<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RequestApprovalResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'action' => $this->action,
            'comment' => $this->comment,
            'approver' => new UserResource($this->whenLoaded('approver')),
            'created_at' => $this->created_at,
        ];
    }
}
