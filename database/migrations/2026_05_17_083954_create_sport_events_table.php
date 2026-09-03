<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sport_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->unique()->constrained('events')->cascadeOnDelete();
            $table->string('sport_type'); // basketball, volleyball, badminton, etc.
            $table->string('format')->default('team'); // individual, team
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sport_events');
    }
};
