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
        Schema::create('competition_teams', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->string('name');
            $table->string('code')->nullable();
            $table->string('color')->nullable();
            $table->string('department')->nullable();
            $table->string('logo_path')->nullable();
            $table->timestamps();

            $table->unique(['event_id', 'name']);
            $table->index('event_id');
        });

        Schema::table('sport_teams', function (Blueprint $table) {
            $table->foreignId('competition_team_id')->nullable()->after('sport_event_id')->constrained('competition_teams')->nullOnDelete();
        });

        Schema::table('cultural_entries', function (Blueprint $table) {
            $table->foreignId('competition_team_id')->nullable()->after('cultural_event_id')->constrained('competition_teams')->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('cultural_entries', function (Blueprint $table) {
            $table->dropConstrainedForeignId('competition_team_id');
        });

        Schema::table('sport_teams', function (Blueprint $table) {
            $table->dropConstrainedForeignId('competition_team_id');
        });

        Schema::dropIfExists('competition_teams');
    }
};
