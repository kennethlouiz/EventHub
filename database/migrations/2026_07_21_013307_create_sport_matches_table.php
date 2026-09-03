<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sport_matches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sport_event_id')->constrained('sport_events')->cascadeOnDelete();
            $table->foreignId('home_team_id')->nullable()->constrained('sport_teams')->nullOnDelete();
            $table->foreignId('away_team_id')->nullable()->constrained('sport_teams')->nullOnDelete();
            $table->unsignedSmallInteger('round')->default(1);
            $table->timestamp('scheduled_at')->nullable();
            $table->string('venue')->nullable();
            $table->string('status')->default('scheduled'); // scheduled, in_progress, completed, cancelled
            $table->unsignedInteger('home_score')->nullable();
            $table->unsignedInteger('away_score')->nullable();
            $table->timestamps();

            $table->index(['sport_event_id', 'round']);
            $table->index('scheduled_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sport_matches');
    }
};
