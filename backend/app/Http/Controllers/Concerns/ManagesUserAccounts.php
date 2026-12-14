<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Office;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

trait ManagesUserAccounts
{
    protected function resolveManagedLevel($request): string
    {
        $level = $request->route('level');

        if (! in_array($level, [User::LEVEL_DEPARTMENT, User::LEVEL_OFFICE, User::LEVEL_STAFF], true)) {
            abort(404);
        }

        return $level;
    }

    protected function assertCanManageLevel(User $actor, string $level): void
    {
        if ($level === User::LEVEL_DEPARTMENT && ! $actor->isAdmin()) {
            abort(403, 'Only administrators can manage department users.');
        }

        if ($level === User::LEVEL_OFFICE && ! ($actor->isAdmin() || $actor->isDepartmentLevel())) {
            abort(403, 'Only administrators and department users can manage office users.');
        }

        if ($level === User::LEVEL_STAFF && ! ($actor->isAdmin() || $actor->isDepartmentLevel() || $actor->isOfficeLevel())) {
            abort(403, 'You cannot manage staff accounts.');
        }
    }

    /**
     * Roles that may be assigned to a target account, enforced against the actor's own authority.
     */
    protected function assignableRoles(User $actor, string $level, ?int $departmentId): Collection
    {
        $roles = Role::query()
            ->with('permissions')
            ->where('level', $level)
            ->where(function ($query) use ($departmentId) {
                $query->whereNull('department_id');

                if ($departmentId) {
                    $query->orWhere('department_id', $departmentId);
                }
            })
            ->orderBy('name')
            ->get();

        if ($actor->isAdmin()) {
            return $roles;
        }

        $actorPermissions = $actor->permissionSlugs();

        return $roles->filter(function (Role $role) use ($actor, $actorPermissions) {
            if (! $actor->isDepartmentLevel() && $role->department_id !== null) {
                return false;
            }

            return $role->permissions->pluck('slug')->diff($actorPermissions)->isEmpty();
        })->values();
    }

    /**
     * @param  array<int, int|string>  $roleIds
     * @return Collection<int, Role>
     */
    protected function validatedRoles(User $actor, array $roleIds, string $level, ?int $departmentId): Collection
    {
        $roleIds = collect($roleIds)->map(fn ($id) => (int) $id)->unique()->values();

        if ($roleIds->isEmpty()) {
            throw ValidationException::withMessages(['role_ids' => ['Select at least one role.']]);
        }

        $assignable = $this->assignableRoles($actor, $level, $departmentId)->keyBy('id');

        foreach ($roleIds as $roleId) {
            if (! $assignable->has($roleId)) {
                throw ValidationException::withMessages([
                    'role_ids' => ['One or more selected roles are outside your authority or department.'],
                ]);
            }
        }

        return $assignable->only($roleIds->all())->values();
    }

    /**
     * Validate direct permission grants and prevent privilege escalation.
     *
     * @param  array<int, string>|null  $slugs
     * @return Collection<int, Permission>
     */
    protected function validatedExtraPermissions(User $actor, ?array $slugs): Collection
    {
        if ($slugs === null) {
            return collect();
        }

        $slugs = collect($slugs)->unique()->values();
        $permissions = Permission::whereIn('slug', $slugs)->get();

        if ($permissions->count() !== $slugs->count()) {
            throw ValidationException::withMessages(['permissions' => ['One or more permissions are invalid.']]);
        }

        if (! $actor->isAdmin()) {
            $notOwned = $permissions->pluck('slug')->diff($actor->permissionSlugs());

            if ($notOwned->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'permissions' => ['You cannot grant permissions that you do not hold yourself.'],
                ]);
            }
        }

        return $permissions;
    }

    /**
     * Resolve and enforce department/office placement for a target user.
     *
     * @return array{department_id: int|null, office_id: int|null}
     */
    protected function resolveOrganization(User $actor, string $level, array $data): array
    {
        if ($level === User::LEVEL_DEPARTMENT) {
            $departmentId = isset($data['department_id']) ? (int) $data['department_id'] : null;

            if (! $departmentId) {
                throw ValidationException::withMessages(['department_id' => ['A department is required.']]);
            }

            return ['department_id' => $departmentId, 'office_id' => null];
        }

        $officeId = isset($data['office_id']) ? (int) $data['office_id'] : null;

        if ($actor->isOfficeLevel()) {
            $officeId = (int) $actor->office_id;
        }

        if (! $officeId) {
            throw ValidationException::withMessages(['office_id' => ['An office is required.']]);
        }

        $office = Office::query()->findOrFail($officeId);

        if ($actor->isDepartmentLevel() && (int) $office->department_id !== (int) $actor->department_id) {
            throw ValidationException::withMessages(['office_id' => ['The selected office is outside your department.']]);
        }

        if (isset($data['department_id']) && (int) $data['department_id'] !== (int) $office->department_id) {
            throw ValidationException::withMessages(['office_id' => ['The selected office does not belong to the selected department.']]);
        }

        return ['department_id' => (int) $office->department_id, 'office_id' => (int) $office->id];
    }

    /**
     * @param  Collection<int, Role>  $roles
     * @param  Collection<int, Permission>  $extraPermissions
     */
    protected function syncAccess(User $user, Collection $roles, Collection $extraPermissions): void
    {
        $user->roles()->sync($roles->pluck('id')->all());

        $sync = $extraPermissions->mapWithKeys(fn (Permission $permission) => [
            $permission->id => ['granted' => true],
        ])->all();

        $user->directPermissions()->sync($sync);
        $user->unsetRelation('roles')->unsetRelation('directPermissions');
    }

    protected function generateUsername(string $name, string $email): string
    {
        $base = Str::slug(Str::before($email, '@') ?: $name, '_') ?: 'user';
        $base = Str::limit($base, 45, '');
        $candidate = $base;
        $suffix = 1;

        while (User::withTrashed()->where('username', $candidate)->exists()) {
            $candidate = $base.'_'.$suffix++;
        }

        return $candidate;
    }

    protected function generateEmployeeCode(string $prefix = 'EMP'): string
    {
        do {
            $code = $prefix.'-'.strtoupper(Str::random(6));
        } while (User::withTrashed()->where('employee_code', $code)->exists());

        return $code;
    }
}
