<?php

namespace App\Http\Controllers;

use App\Http\Requests\RoleRequest;
use App\Http\Resources\PermissionResource;
use App\Http\Resources\RoleResource;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Support\Permissions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RoleController extends Controller
{
    public function index(Request $request)
    {
        $actor = $request->user();
        $perPage = min(max((int) $request->integer('per_page', 20), 1), 100);

        $query = Role::query()
            ->with(['permissions', 'department:id,name'])
            ->withCount('users')
            ->when($request->filled('level'), fn ($q) => $q->where('level', $request->string('level')->toString()))
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('description', 'like', "%{$search}%"));
            });

        if ($actor->isDepartmentLevel()) {
            $query->where(function ($q) use ($actor) {
                $q->whereNull('department_id')->orWhere('department_id', $actor->department_id);
            })->whereIn('level', [User::LEVEL_OFFICE, User::LEVEL_STAFF]);
        } elseif ($actor->isOfficeLevel()) {
            $query->where('level', User::LEVEL_STAFF)->where(function ($q) use ($actor) {
                $q->whereNull('department_id')->orWhere('department_id', $actor->department_id);
            });
        } elseif (! $actor->isAdmin()) {
            $query->whereRaw('1 = 0');
        }

        $roles = $query->orderBy('level')->orderBy('name')->paginate($perPage);

        return $this->paginated($roles, 'Roles loaded.', fn (Role $role) => new RoleResource($role));
    }

    public function store(RoleRequest $request)
    {
        $actor = $request->user();
        $data = $request->validated();

        $this->assertLevelAuthority($actor, $data['level']);
        $data['department_id'] = $this->resolveRoleDepartment($actor, $data);
        $data['slug'] = $this->uniqueSlug($data['slug'] ?? $data['name']);
        $data['is_system'] = false;

        $permissions = $this->validatedPermissions($actor, $data['permissions'] ?? []);

        $role = DB::transaction(function () use ($data, $permissions) {
            $role = Role::create([
                'name' => $data['name'],
                'slug' => $data['slug'],
                'level' => $data['level'],
                'department_id' => $data['department_id'],
                'description' => $data['description'] ?? null,
                'is_system' => false,
            ]);
            $role->permissions()->sync($permissions->pluck('id')->all());

            return $role;
        });

        ActivityLogger::log('role.created', 'Created role '.$role->name, $role);

        return $this->success(new RoleResource($role->load('permissions')->loadCount('users')), 'Role created successfully.', null, 201);
    }

    public function show(Request $request, Role $role)
    {
        $this->assertRoleVisible($request->user(), $role);

        return $this->success(new RoleResource($role->load(['permissions', 'department'])->loadCount('users')));
    }

    public function update(RoleRequest $request, Role $role)
    {
        $actor = $request->user();
        $this->assertRoleVisible($actor, $role);

        if (! $actor->isAdmin() && $role->department_id !== $actor->department_id) {
            return $this->error('Global roles can only be modified by an administrator.', 403);
        }

        if ($role->is_system && ! $actor->isAdmin()) {
            return $this->error('System roles can only be modified by an administrator.', 403);
        }

        $data = $request->validated();
        $this->assertLevelAuthority($actor, $data['level']);

        if ($role->is_system && ($data['level'] !== $role->level || (int) ($data['department_id'] ?? 0) !== (int) ($role->department_id ?? 0))) {
            return $this->error('The level or scope of a system role cannot be changed.', 422);
        }

        $departmentId = $this->resolveRoleDepartment($actor, $data, $role);

        $permissions = array_key_exists('permissions', $data)
            ? $this->validatedPermissions($actor, $data['permissions'])
            : null;

        $role->update([
            'name' => $data['name'],
            'slug' => $data['slug'] ?? $role->slug,
            'level' => $data['level'],
            'department_id' => $departmentId,
            'description' => $data['description'] ?? null,
        ]);

        if ($permissions !== null) {
            $role->permissions()->sync($permissions->pluck('id')->all());
        }

        ActivityLogger::log('role.updated', 'Updated role '.$role->name, $role);

        return $this->success(new RoleResource($role->fresh()->load(['permissions', 'department'])->loadCount('users')), 'Role updated successfully.');
    }

    public function destroy(Request $request, Role $role)
    {
        $actor = $request->user();
        $this->assertRoleVisible($actor, $role);

        if ($role->is_system) {
            return $this->error('System roles cannot be deleted.', 422);
        }

        if (! $actor->isAdmin() && $role->department_id !== $actor->department_id) {
            return $this->error('You cannot delete this role.', 403);
        }

        if ($role->users()->exists()) {
            return $this->error('This role is assigned to users. Reassign them before deleting the role.', 422);
        }

        $name = $role->name;
        $role->delete();
        ActivityLogger::log('role.deleted', 'Deleted role '.$name);

        return $this->success(null, 'Role deleted successfully.');
    }

    public function syncPermissions(Request $request, Role $role)
    {
        $actor = $request->user();
        $this->assertRoleVisible($actor, $role);

        if (! $actor->isAdmin() && $role->department_id !== $actor->department_id) {
            return $this->error('Global roles can only be modified by an administrator.', 403);
        }

        if ($role->is_system && ! $actor->isAdmin()) {
            return $this->error('System roles can only be modified by an administrator.', 403);
        }

        $data = $request->validate([
            'permissions' => ['present', 'array'],
            'permissions.*' => ['string', 'exists:permissions,slug'],
        ]);

        $permissions = $this->validatedPermissions($actor, $data['permissions']);
        $role->permissions()->sync($permissions->pluck('id')->all());

        ActivityLogger::log('role.permissions_updated', 'Updated permissions for role '.$role->name, $role);

        return $this->success(new RoleResource($role->fresh()->load('permissions')->loadCount('users')), 'Role permissions updated.');
    }

    private function assertRoleVisible(User $actor, Role $role): void
    {
        if ($actor->isAdmin()) {
            return;
        }

        if ($actor->isDepartmentLevel()) {
            abort_unless(
                in_array($role->level, [User::LEVEL_OFFICE, User::LEVEL_STAFF], true)
                && ($role->department_id === null || $role->department_id === $actor->department_id),
                403
            );

            return;
        }

        if ($actor->isOfficeLevel()) {
            abort_unless(
                $role->level === User::LEVEL_STAFF
                && ($role->department_id === null || $role->department_id === $actor->department_id),
                403
            );

            return;
        }

        abort(403);
    }

    private function assertLevelAuthority(User $actor, string $level): void
    {
        if ($actor->isAdmin()) {
            return;
        }

        if ($actor->isDepartmentLevel() && in_array($level, [User::LEVEL_OFFICE, User::LEVEL_STAFF], true)) {
            return;
        }

        if ($actor->isOfficeLevel() && $level === User::LEVEL_STAFF) {
            return;
        }

        throw ValidationException::withMessages(['level' => ['You cannot create or modify roles at this level.']]);
    }

    private function resolveRoleDepartment(User $actor, array $data, ?Role $existing = null): ?int
    {
        if ($actor->isDepartmentLevel()) {
            return (int) $actor->department_id;
        }

        if ($actor->isOfficeLevel()) {
            return $actor->department_id ? (int) $actor->department_id : null;
        }

        // Administrators may create global roles or department-scoped roles.
        if (! empty($data['department_id'])) {
            return (int) $data['department_id'];
        }

        return $existing?->department_id;
    }

    private function uniqueSlug(string $source): string
    {
        $base = Str::slug($source, '_');
        $base = $base !== '' ? $base : 'role';
        $candidate = $base;
        $suffix = 2;

        while (Role::where('slug', $candidate)->exists()) {
            $candidate = $base.'_'.$suffix++;
        }

        return $candidate;
    }

    /**
     * @param  array<int, string>  $slugs
     */
    private function validatedPermissions(User $actor, array $slugs)
    {
        $slugs = collect($slugs)->unique()->values();
        $permissions = Permission::whereIn('slug', $slugs)->get();

        if ($permissions->count() !== $slugs->count()) {
            throw ValidationException::withMessages(['permissions' => ['One or more permissions are invalid.']]);
        }

        if (! $actor->isAdmin()) {
            $excess = $permissions->pluck('slug')->diff($actor->permissionSlugs());

            if ($excess->isNotEmpty()) {
                throw ValidationException::withMessages([
                    'permissions' => ['You cannot grant permissions that you do not hold yourself.'],
                ]);
            }
        }

        return $permissions;
    }
}
