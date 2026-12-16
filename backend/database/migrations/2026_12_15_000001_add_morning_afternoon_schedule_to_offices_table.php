<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('offices', function (Blueprint $table) {
            $table->time('morning_start_time')->default('08:00:00')->after('work_end_time');
            $table->time('morning_end_time')->default('12:00:00')->after('morning_start_time');
            $table->time('afternoon_start_time')->default('13:00:00')->after('morning_end_time');
            $table->time('afternoon_end_time')->default('17:00:00')->after('afternoon_start_time');
        });

        DB::table('offices')->update([
            'morning_start_time' => DB::raw("COALESCE(work_start_time, '08:00:00')"),
            'morning_end_time' => '12:00:00',
            'afternoon_start_time' => '13:00:00',
            'afternoon_end_time' => DB::raw("COALESCE(work_end_time, '17:00:00')"),
        ]);
    }

    public function down(): void
    {
        Schema::table('offices', function (Blueprint $table) {
            $table->dropColumn([
                'morning_start_time',
                'morning_end_time',
                'afternoon_start_time',
                'afternoon_end_time',
            ]);
        });
    }
};
