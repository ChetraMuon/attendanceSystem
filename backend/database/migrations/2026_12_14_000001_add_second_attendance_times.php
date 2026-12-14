<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            if (! Schema::hasColumn('attendances', 'check_in_at_2')) {
                $table->timestamp('check_in_at_2')->nullable()->after('check_out_at');
            }
            if (! Schema::hasColumn('attendances', 'check_out_at_2')) {
                $table->timestamp('check_out_at_2')->nullable()->after('check_in_at_2');
            }
            if (! Schema::hasColumn('attendances', 'check_in_ip_2')) {
                $table->string('check_in_ip_2', 45)->nullable()->after('check_out_ip');
            }
            if (! Schema::hasColumn('attendances', 'check_out_ip_2')) {
                $table->string('check_out_ip_2', 45)->nullable()->after('check_in_ip_2');
            }
        });
    }

    public function down(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->dropColumn([
                'check_in_at_2',
                'check_out_at_2',
                'check_in_ip_2',
                'check_out_ip_2',
            ]);
        });
    }
};
