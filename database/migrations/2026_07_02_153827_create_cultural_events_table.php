<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cultural_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->unique()->constrained('events')->cascadeOnDelete();
            $table->text('contests')->nullable();
            $table->text('contest_mechanics')->nullable();
            $table->text('judging_criteria')->nullable();
            $table->string('venue')->nullable();
            $table->text('judges')->nullable();
            $table->text('performance_schedule')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cultural_events');
    }
};
