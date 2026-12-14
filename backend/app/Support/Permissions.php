<?php

namespace App\Support;

class Permissions
{
    /**
     * Canonical permission definitions. Grouped for the role-management UI.
     *
     * @return array<string, array<string, array{name: string, description: string}>>
     */
    public static function groups(): array
    {
        return [
            'Dashboard' => [
                'view_dashboard' => ['name' => 'View dashboard', 'description' => 'Access the role dashboard and summary statistics.'],
            ],
            'Organization' => [
                'manage_departments' => ['name' => 'Manage departments', 'description' => 'Create, edit, deactivate and delete departments.'],
                'manage_department_users' => ['name' => 'Manage department users', 'description' => 'Create and manage department-level user accounts.'],
                'manage_offices' => ['name' => 'Manage offices', 'description' => 'Create and manage offices inside the department.'],
                'manage_office_users' => ['name' => 'Manage office users', 'description' => 'Create and manage office-level user accounts.'],
                'manage_staff' => ['name' => 'Manage staff', 'description' => 'Create and manage staff accounts.'],
            ],
            'Attendance' => [
                'view_attendance' => ['name' => 'View attendance', 'description' => 'View attendance records and working hours.'],
                'manage_attendance' => ['name' => 'Manage attendance', 'description' => 'Manage attendance entries and reports.'],
            ],
            'Permission requests' => [
                'view_permission_requests' => ['name' => 'View permission requests', 'description' => 'View permission requests and supporting evidence.'],
                'approve_permission_requests' => ['name' => 'Approve permission requests', 'description' => 'Approve or reject permission requests.'],
                'submit_permission_requests' => ['name' => 'Submit permission requests', 'description' => 'Submit personal permission requests.'],
            ],
            'Field work' => [
                'view_field_work' => ['name' => 'View field work', 'description' => 'View field work requests and evidence.'],
                'approve_field_work' => ['name' => 'Approve field work', 'description' => 'Approve or reject field work requests.'],
                'submit_field_work' => ['name' => 'Submit field work', 'description' => 'Submit personal field work requests.'],
            ],
            'Reports' => [
                'view_reports' => ['name' => 'View reports', 'description' => 'Access attendance analytics and report pages.'],
                'export_reports' => ['name' => 'Export reports', 'description' => 'Download report exports as PDF or Excel.'],
            ],
            'Administration' => [
                'manage_roles' => ['name' => 'Manage roles', 'description' => 'Create roles and assign permissions.'],
                'manage_company_ips' => ['name' => 'Manage company IPs', 'description' => 'Configure authorized office IP addresses.'],
                'view_activity_logs' => ['name' => 'View activity logs', 'description' => 'Review the security activity trail.'],
            ],
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function slugs(): array
    {
        return collect(self::groups())->flatMap(fn ($permissions) => array_keys($permissions))->values()->all();
    }

    public static function all(): array
    {
        $all = [];
        foreach (self::groups() as $group => $permissions) {
            foreach ($permissions as $slug => $meta) {
                $all[] = ['slug' => $slug, 'group' => $group] + $meta;
            }
        }

        return $all;
    }
}
