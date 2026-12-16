<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('assignment_titles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('department_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 150);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['department_id', 'title']);
        });

        Schema::table('field_work_requests', function (Blueprint $table) {
            $table->foreignId('assignment_title_id')
                ->nullable()
                ->after('title')
                ->constrained('assignment_titles')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('field_work_requests', function (Blueprint $table) {
            $table->dropConstrainedForeignId('assignment_title_id');
        });

        Schema::dropIfExists('assignment_titles');
    }
};
