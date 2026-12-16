<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $permissionId = DB::table('permissions')->where('slug', 'submit_field_work')->value('id');
        if (! $permissionId) {
            return;
        }

        $roleIds = DB::table('roles')->where('slug', 'staff')->pluck('id');
        if ($roleIds->isNotEmpty()) {
            DB::table('role_permissions')
                ->whereIn('role_id', $roleIds)
                ->where('permission_id', $permissionId)
                ->delete();
        }
    }

    public function down(): void
    {
        $permissionId = DB::table('permissions')->where('slug', 'submit_field_work')->value('id');
        $roleId = DB::table('roles')->where('slug', 'staff')->value('id');
        if ($permissionId && $roleId) {
            DB::table('role_permissions')->updateOrInsert(
                ['role_id' => $roleId, 'permission_id' => $permissionId],
                []
            );
        }
    }
};
