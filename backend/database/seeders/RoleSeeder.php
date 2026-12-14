<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use App\Support\Permissions;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        $all = Permission::whereIn('slug', Permissions::slugs())->pluck('id', 'slug');

        $definitions = [
            [
                'name' => 'Super Admin',
                'slug' => 'super-admin',
                'level' => 'admin',
                'description' => 'Full access to every module, organization and setting.',
                'permissions' => Permissions::slugs(),
            ],
            [
                'name' => 'Department Manager',
                'slug' => 'department-manager',
                'level' => 'department',
                'description' => 'Manages offices, office users and staff inside one department.',
                'permissions' => [
                    'view_dashboard', 'manage_offices', 'manage_office_users', 'manage_staff',
                    'view_attendance', 'manage_attendance', 'view_permission_requests',
                    'approve_permission_requests', 'view_field_work', 'approve_field_work',
                    'view_reports', 'export_reports', 'manage_roles',
                    'submit_permission_requests', 'submit_field_work',
                ],
            ],
            [
                'name' => 'Office Manager',
                'slug' => 'office-manager',
                'level' => 'office',
                'description' => 'Manages staff, attendance and requests inside one office.',
                'permissions' => [
                    'view_dashboard', 'manage_staff', 'view_attendance', 'manage_attendance',
                    'view_permission_requests', 'approve_permission_requests',
                    'view_field_work', 'approve_field_work', 'view_reports', 'export_reports',
                    'submit_permission_requests', 'submit_field_work',
                ],
            ],
            [
                'name' => 'Staff',
                'slug' => 'staff',
                'level' => 'staff',
                'description' => 'Checks in and out, and submits permission and field work requests.',
                'permissions' => [
                    'view_dashboard', 'view_attendance', 'view_permission_requests',
                    'submit_permission_requests', 'view_field_work', 'submit_field_work',
                ],
            ],
        ];

        foreach ($definitions as $definition) {
            $role = Role::updateOrCreate(
                ['slug' => $definition['slug']],
                [
                    'name' => $definition['name'],
                    'level' => $definition['level'],
                    'department_id' => null,
                    'description' => $definition['description'],
                    'is_system' => true,
                ]
            );

            $role->permissions()->sync(
                collect($definition['permissions'])->map(fn ($slug) => $all->get($slug))->filter()->values()->all()
            );
        }
    }
}
