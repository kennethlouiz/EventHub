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
        Schema::create('competition_protests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->foreignId('sport_event_id')->nullable()->constrained('sport_events')->nullOnDelete();
            $table->foreignId('cultural_event_id')->nullable()->constrained('cultural_events')->nullOnDelete();
            $table->foreignId('sport_match_id')->nullable()->constrained('sport_matches')->nullOnDelete();
            $table->foreignId('organization_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignId('student_id')->nullable()->constrained('students')->nullOnDelete();
            $table->timestamp('match_concluded_at')->nullable();
            $table->timestamp('filed_at');
            $table->decimal('fee_amount', 10, 2)->default(5000.00);
            $table->boolean('fee_paid')->default(false);
            $table->string('game_name');
            $table->string('contested_decision');
            $table->text('reason');
            $table->enum('status', ['pending', 'under_review', 'upheld', 'dismissed'])->default('pending');
            $table->text('adjudication_notes')->nullable();
            $table->string('adjudicated_by')->nullable();
            $table->timestamp('adjudicated_at')->nullable();
            $table->timestamps();

            $table->index(['event_id', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('competition_protests');
    }
};
