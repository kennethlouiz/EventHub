<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Add optional ordered form sections without discarding existing question identities.
 *
 * Deleting a section nulls its FK; application synchronization can first move
 * questions to another section. Rollback removes grouping metadata, not questions.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('registration_form_sections', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->unsignedSmallInteger('order')->default(0);
            $table->timestamps();
            $table->index(['event_id', 'order']);
        });
        Schema::create('evaluation_form_sections', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('evaluation_form_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->unsignedSmallInteger('order')->default(0);
            $table->timestamps();
            $table->index(['evaluation_form_id', 'order']);
        });
        Schema::table('registration_questions', function (Blueprint $table): void {
            $table->foreignId('section_id')->nullable()->constrained('registration_form_sections')->nullOnDelete();
        });
        Schema::table('evaluation_questions', function (Blueprint $table): void {
            $table->foreignId('section_id')->nullable()->constrained('evaluation_form_sections')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('registration_questions', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('section_id');
        });
        Schema::table('evaluation_questions', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('section_id');
        });
        Schema::dropIfExists('evaluation_form_sections');
        Schema::dropIfExists('registration_form_sections');
    }
};
