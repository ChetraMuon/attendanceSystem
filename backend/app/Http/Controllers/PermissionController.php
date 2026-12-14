<?php

namespace App\Http\Controllers;

use App\Http\Resources\PermissionResource;
use App\Models\Permission;
use App\Support\Permissions;
use Illuminate\Http\Request;

class PermissionController extends Controller
{
    public function index(Request $request)
    {
        $actor = $request->user();
        $permissions = Permission::orderBy('group')->orderBy('name')->get();
        $assignable = $actor->isAdmin()
            ? $permissions->pluck('slug')
            : $permissions->pluck('slug')->intersect($actor->permissionSlugs())->values();

        $groups = collect(Permissions::groups())->map(fn ($group, $name) => [
            'name' => $name,
            'permissions' => collect($group)->map(fn ($meta, $slug) => [
                'slug' => $slug,
                'name' => $meta['name'],
                'description' => $meta['description'],
                'assignable' => $assignable->contains($slug),
            ])->values(),
        ])->values();

        return $this->success([
            'permissions' => PermissionResource::collection($permissions),
            'groups' => $groups,
            'assignable_slugs' => $assignable,
        ]);
    }
}
