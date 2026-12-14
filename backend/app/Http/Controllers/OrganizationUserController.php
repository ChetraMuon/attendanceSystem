<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\ManagesUserAccounts;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrganizationUserController extends Controller
{
    use ManagesUserAccounts;

    public function index(Request $request)
    {
        $actor = $request->user();
        $level = $this->resolveManagedLevel($request);
        $this->assertCanManageLevel($actor, $level);

        $perPage = min(max((int) $request->integer('per_page', 15), 1), 100);

        $query = User::query()
            ->where('level', $level)
            ->with(['department:id,name,code', 'office:id,name,code,department_id', 'roles.permissions', 'directPermissions', 'staffProfile'])
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('username', 'like', "%{$search}%"));
            })
            ->when($request->filled('office_id'), fn ($q) => $q->where('office_id', $request->integer('office_id')))
            ->when($request->filled('department_id'), fn ($q) => $q->where('department_id', $request->integer('department_id')))
            ->when($request->filled('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')));

        if ($actor->isDepartmentLevel()) {
            $query->where('department_id', $actor->department_id);
        } elseif ($actor->isOfficeLevel()) {
            $query->where('office_id', $actor->office_id);
        }

        $users = $query->orderBy('name')->paginate($perPage);

        return $this->paginated($users, 'Users loaded.', fn (User $user) => new UserResource($user));
    }

    public function store(StoreUserRequest $request)
    {
        $actor = $request->user();
        $level = $this->resolveManagedLevel($request);
        $this->assertCanManageLevel($actor, $level);
        $data = $request->validated();

        $organization = $this->resolveOrganization($actor, $level, $data);
        $roles = $this->validatedRoles($actor, $data['role_ids'], $level, $organization['department_id']);
        $extraPermissions = $this->validatedExtraPermissions($actor, $data['permissions'] ?? []);

        $userData = Arr::only($data, [
            'name', 'email', 'password', 'phone', 'job_title', 'employee_code', 'is_active',
        ]);
        $userData['username'] = $data['username'] ?? $this->generateUsername($data['name'], $data['email']);
        $userData['level'] = $level;
        $userData['department_id'] = $organization['department_id'];
        $userData['office_id'] = $organization['office_id'];
        $userData['is_active'] = $data['is_active'] ?? true;

        $user = DB::transaction(function () use ($userData, $roles, $extraPermissions) {
            $user = User::create($userData);
            $this->syncAccess($user, $roles, $extraPermissions);

            return $user;
        });

        ActivityLogger::log('user.created', 'Created '.$level.' account '.$user->name, $user);

        return $this->success(
            new UserResource($user->fresh()->load(['department', 'office', 'roles.permissions', 'directPermissions', 'staffProfile'])),
            ucfirst($level).' user created successfully.',
            null,
            201
        );
    }

    public function show(Request $request, User $user)
    {
        $actor = $request->user();
        $level = $this->resolveManagedLevel($request);
        abort_unless($user->level === $level, 404);
        $this->assertCanManageLevel($actor, $level);
        $this->authorize('view', $user);

        $user->load(['department', 'office', 'roles.permissions', 'directPermissions', 'staffProfile']);

        return $this->success(new UserResource($user));
    }

    public function update(UpdateUserRequest $request, User $user)
    {
        $actor = $request->user();
        $level = $this->resolveManagedLevel($request);
        abort_unless($user->level === $level, 404);
        $this->assertCanManageLevel($actor, $level);
        $this->authorize('update', $user);

        if (! $actor->isAdmin() && $user->id === $actor->id) {
            return $this->error('Use your profile page to update your own account.', 403);
        }

        $data = $request->validated();

        $orgSource = array_merge([
            'department_id' => $user->department_id,
            'office_id' => $user->office_id,
        ], Arr::only($data, ['department_id', 'office_id']));

        if ($level === User::LEVEL_DEPARTMENT) {
            $orgSource['department_id'] = $data['department_id'] ?? $user->department_id;
        }

        $organization = $this->resolveOrganization($actor, $level, $orgSource);

        $roles = null;
        if (array_key_exists('role_ids', $data)) {
            $roles = $this->validatedRoles($actor, $data['role_ids'], $level, $organization['department_id']);
        }

        $extraPermissions = array_key_exists('permissions', $data)
            ? $this->validatedExtraPermissions($actor, $data['permissions'])
            : null;

        $userData = Arr::only($data, ['name', 'email', 'phone', 'job_title', 'employee_code', 'is_active']);
        $userData['username'] = $data['username'] ?? $user->username;
        $userData['department_id'] = $organization['department_id'];
        $userData['office_id'] = $organization['office_id'];

        if (! empty($data['password'])) {
            $userData['password'] = $data['password'];
        }

        if (array_key_exists('is_active', $data) && ! $data['is_active']) {
            $userData['is_active'] = false;
        }

        DB::transaction(function () use ($user, $userData, $roles, $extraPermissions) {
            $user->update($userData);

            if ($roles !== null) {
                $user->roles()->sync($roles->pluck('id')->all());
            }

            if ($extraPermissions !== null) {
                $sync = $extraPermissions->mapWithKeys(fn ($permission) => [$permission->id => ['granted' => true]])->all();
                $user->directPermissions()->sync($sync);
            }

            if (isset($userData['is_active']) && $userData['is_active'] === false) {
                $user->tokens()->delete();
            }
        });

        $user->unsetRelation('roles')->unsetRelation('directPermissions');
        $user->refresh()->load(['department', 'office', 'roles.permissions', 'directPermissions', 'staffProfile']);

        ActivityLogger::log('user.updated', 'Updated '.$level.' account '.$user->name, $user);

        return $this->success(new UserResource($user), 'User updated successfully.');
    }

    public function destroy(Request $request, User $user)
    {
        $actor = $request->user();
        $level = $this->resolveManagedLevel($request);
        abort_unless($user->level === $level, 404);
        $this->assertCanManageLevel($actor, $level);
        $this->authorize('delete', $user);

        if ($user->is($actor)) {
            return $this->error('You cannot delete your own account.', 422);
        }

        $name = $user->name;
        DB::transaction(function () use ($user) {
            $user->forceFill(['is_active' => false])->save();
            $user->tokens()->delete();
            $user->delete();
        });

        ActivityLogger::log('user.deleted', 'Deleted '.$level.' account '.$name, $user);

        return $this->success(null, 'User deleted successfully.');
    }

    public function resetPassword(Request $request, User $user)
    {
        $actor = $request->user();
        $level = $this->resolveManagedLevel($request);
        abort_unless($user->level === $level, 404);
        $this->assertCanManageLevel($actor, $level);
        $this->authorize('update', $user);

        $password = Str::password(12, symbols: false);
        $user->forceFill(['password' => $password])->save();
        $user->tokens()->delete();

        ActivityLogger::log('user.password_reset', 'Reset password for '.$user->name, $user);

        return $this->success([
            'temporary_password' => $password,
            'user' => new UserResource($user->load(['department', 'office', 'roles.permissions', 'directPermissions'])),
        ], 'Password reset successfully. Share the temporary password securely.');
    }

    public function toggleActive(Request $request, User $user)
    {
        $actor = $request->user();
        $level = $this->resolveManagedLevel($request);
        abort_unless($user->level === $level, 404);
        $this->assertCanManageLevel($actor, $level);
        $this->authorize('update', $user);

        if ($user->is($actor)) {
            return $this->error('You cannot deactivate your own account.', 422);
        }

        $user->forceFill(['is_active' => ! $user->is_active])->save();

        if (! $user->is_active) {
            $user->tokens()->delete();
        }

        ActivityLogger::log($user->is_active ? 'user.activated' : 'user.deactivated', ($user->is_active ? 'Activated ' : 'Deactivated ').$user->name, $user);

        return $this->success(
            new UserResource($user->load(['department', 'office', 'roles.permissions', 'directPermissions'])),
            $user->is_active ? 'Account activated.' : 'Account deactivated.'
        );
    }
}
