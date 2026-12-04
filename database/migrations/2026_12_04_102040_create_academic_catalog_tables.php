<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('colleges', function (Blueprint $table): void {
            $table->id();
            $table->string('code', 32);
            $table->string('code_key', 32)->unique();
            $table->string('name');
            $table->json('aliases');
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('academic_programs', function (Blueprint $table): void {
            $table->id();
            $table->string('code', 32);
            $table->string('code_key', 32)->unique();
            $table->string('name');
            $table->json('aliases');
            $table->json('year_levels');
            $table->json('sections');
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('academic_program_college', function (Blueprint $table): void {
            $table->foreignId('college_id')->constrained()->restrictOnDelete();
            $table->foreignId('academic_program_id')->constrained()->restrictOnDelete();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->primary(['college_id', 'academic_program_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('academic_program_college');
        Schema::dropIfExists('academic_programs');
        Schema::dropIfExists('colleges');
    }
};
