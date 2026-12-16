<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('field_work_requests', function (Blueprint $table) {
            $table->foreignId('assigned_by')->nullable()->after('status')->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('field_work_requests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('assigned_by');
        });
    }
};
