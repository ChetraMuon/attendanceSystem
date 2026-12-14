<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RoleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'level' => $this->level,
            'department_id' => $this->department_id,
            'description' => $this->description,
            'is_system' => (bool) $this->is_system,
            'permissions' => PermissionResource::collection($this->whenLoaded('permissions')),
            'permission_slugs' => $this->whenLoaded('permissions', fn () => $this->permissions->pluck('slug')->values()),
            'users_count' => $this->whenCounted('users'),
            'department' => new DepartmentResource($this->whenLoaded('department')),
            'created_at' => $this->created_at,
        ];
    }
}
