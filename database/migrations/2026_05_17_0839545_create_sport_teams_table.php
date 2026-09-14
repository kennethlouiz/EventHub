<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('sport_teams')) {
            Schema::create('sport_teams', function (Blueprint $table) {
                $table->id();
                $table->foreignId('sport_event_id')->constrained('sport_events')->cascadeOnDelete();
                $table->string('name');
                $table->string('department')->nullable();
                $table->timestamps();

                $table->index('sport_event_id');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('sport_teams');
    }
};
