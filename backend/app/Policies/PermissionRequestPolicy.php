<?php

namespace App\Policies;

use App\Models\PermissionRequest;
use App\Models\User;

class PermissionRequestPolicy
{
    public function view(User $actor, PermissionRequest $request): bool
    {
        if ($actor->id === $request->user_id) {
            return true;
        }

        return $this->inScope($actor, $request);
    }

    public function approve(User $actor, PermissionRequest $request): bool
    {
        return $actor->id !== $request->user_id
            && $request->isPending()
            && $this->inScope($actor, $request);
    }

    private function inScope(User $actor, PermissionRequest $request): bool
    {
        return match ($actor->level) {
            User::LEVEL_ADMIN => true,
            User::LEVEL_DEPARTMENT => $actor->department_id === $request->department_id,
            User::LEVEL_OFFICE => $actor->office_id === $request->office_id,
            default => false,
        };
    }
}
