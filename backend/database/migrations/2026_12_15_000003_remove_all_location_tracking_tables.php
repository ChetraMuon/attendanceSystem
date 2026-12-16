<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach ([
            'permission_requests' => ['latitude', 'longitude', 'accuracy', 'location_address'],
            'field_work_requests' => ['latitude', 'longitude', 'accuracy', 'location_address'],
            'offices' => ['latitude', 'longitude'],
        ] as $tableName => $columns) {
            if (! Schema::hasTable($tableName)) continue;
            $existing = array_values(array_filter(
                $columns,
                fn (string $column) => Schema::hasColumn($tableName, $column)
            ));
            if ($existing) {
                Schema::table($tableName, function (Blueprint $table) use ($existing) {
                    $table->dropColumn($existing);
                });
            }
        }

        Schema::dropIfExists('attendance_locations');
    }

    public function down(): void
    {
        Schema::table('permission_requests', function (Blueprint $table) {
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->decimal('accuracy', 10, 2)->nullable();
            $table->string('location_address')->nullable();
        });

        Schema::table('field_work_requests', function (Blueprint $table) {
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->decimal('accuracy', 10, 2)->nullable();
            $table->string('location_address')->nullable();
        });

        Schema::table('offices', function (Blueprint $table) {
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
        });

        Schema::create('attendance_locations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('attendance_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);
            $table->string('ip_address', 45)->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->decimal('accuracy', 10, 2)->nullable();
            $table->string('address')->nullable();
            $table->timestamps();
            $table->unique(['attendance_id', 'type']);
        });
    }
};
