<?php

namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    public function view(User $actor, User $target): bool
    {
        if ($actor->id === $target->id || $actor->isAdmin()) {
            return true;
        }

        return match ($actor->level) {
            User::LEVEL_DEPARTMENT => $target->department_id === $actor->department_id,
            User::LEVEL_OFFICE => $target->office_id === $actor->office_id,
            default => false,
        };
    }

    public function update(User $actor, User $target): bool
    {
        if ($actor->isAdmin()) {
            return true;
        }

        if ($actor->id === $target->id) {
            return true;
        }

        if ($target->level === User::LEVEL_ADMIN || $target->level === User::LEVEL_DEPARTMENT) {
            return false;
        }

        return match ($actor->level) {
            User::LEVEL_DEPARTMENT => $target->department_id === $actor->department_id,
            User::LEVEL_OFFICE => $target->office_id === $actor->office_id && $target->level === User::LEVEL_STAFF,
            default => false,
        };
    }

    public function delete(User $actor, User $target): bool
    {
        if ($actor->id === $target->id || $target->isAdmin()) {
            return false;
        }

        return $this->update($actor, $target);
    }
}
