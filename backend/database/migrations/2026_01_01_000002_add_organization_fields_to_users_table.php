<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('username', 60)->nullable()->unique()->after('email');
            $table->string('level', 20)->default('staff')->index()->after('password');
            $table->foreignId('department_id')->nullable()->after('level')
                ->constrained('departments')->nullOnDelete();
            $table->foreignId('office_id')->nullable()->after('department_id')
                ->constrained('offices')->nullOnDelete();
            $table->string('employee_code', 40)->nullable()->unique()->after('office_id');
            $table->string('job_title')->nullable()->after('employee_code');
            $table->string('phone', 30)->nullable()->after('job_title');
            $table->string('avatar_path')->nullable()->after('phone');
            $table->boolean('is_active')->default(true)->index()->after('avatar_path');
            $table->timestamp('last_login_at')->nullable()->after('is_active');

            $table->index(['level', 'is_active']);
            $table->index(['office_id', 'level']);
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['department_id']);
            $table->dropForeign(['office_id']);
            $table->dropColumn([
                'username', 'level', 'department_id', 'office_id', 'employee_code',
                'job_title', 'phone', 'avatar_path', 'is_active', 'last_login_at',
            ]);
        });
    }
};
