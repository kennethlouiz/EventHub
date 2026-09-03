<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('registration_answers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_registration_id')->constrained('event_registrations')->cascadeOnDelete();
            $table->foreignId('registration_question_id')->constrained('registration_questions')->cascadeOnDelete();
            $table->text('answer_text');
            $table->timestamps();

            $table->unique(['event_registration_id', 'registration_question_id'], 'registration_answers_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('registration_answers');
    }
};
