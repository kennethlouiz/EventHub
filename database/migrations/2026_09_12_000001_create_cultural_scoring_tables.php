<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('cultural_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cultural_event_id')->constrained('cultural_events')->cascadeOnDelete();
            $table->string('department');
            $table->string('contestant_name');
            $table->unsignedInteger('entry_number')->nullable();
            $table->boolean('materials_submitted')->default(true);
            $table->decimal('deductions', 8, 2)->default(0);
            $table->json('deduction_details')->nullable();
            $table->decimal('final_score', 8, 2)->nullable();
            $table->unsignedInteger('rank')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['cultural_event_id', 'department']);
        });

        Schema::create('cultural_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cultural_entry_id')->constrained('cultural_entries')->cascadeOnDelete();
            $table->string('judge_name');
            $table->json('criteria_scores');
            $table->decimal('subtotal', 8, 2)->default(0);
            $table->decimal('deductions', 8, 2)->default(0);
            $table->decimal('total_score', 8, 2)->default(0);
            $table->text('remarks')->nullable();
            $table->timestamps();

            $table->unique(['cultural_entry_id', 'judge_name']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('cultural_scores');
        Schema::dropIfExists('cultural_entries');
    }
};
