<?php

namespace App\Policies;

use App\Models\Office;
use App\Models\User;

class OfficePolicy
{
    public function view(User $actor, Office $office): bool
    {
        return match ($actor->level) {
            User::LEVEL_ADMIN => true,
            User::LEVEL_DEPARTMENT => $actor->department_id === $office->department_id,
            User::LEVEL_OFFICE => $actor->office_id === $office->id,
            default => $actor->office_id === $office->id,
        };
    }

    public function update(User $actor, Office $office): bool
    {
        return $actor->isAdmin()
            || ($actor->level === User::LEVEL_DEPARTMENT && $actor->department_id === $office->department_id);
    }

    public function delete(User $actor, Office $office): bool
    {
        return $this->update($actor, $office);
    }
}
