<?php

namespace App\Policies;

use App\Models\Department;
use App\Models\User;

class DepartmentPolicy
{
    public function view(User $actor, Department $department): bool
    {
        return $actor->isAdmin()
            || ($actor->level === User::LEVEL_DEPARTMENT && $actor->department_id === $department->id)
            || ($actor->level === User::LEVEL_OFFICE && $actor->department_id === $department->id)
            || ($actor->level === User::LEVEL_STAFF && $actor->department_id === $department->id);
    }

    public function update(User $actor, Department $department): bool
    {
        return $actor->isAdmin();
    }

    public function delete(User $actor, Department $department): bool
    {
        return $actor->isAdmin();
    }
}
