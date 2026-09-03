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
        Schema::table('sport_events', function (Blueprint $table) {
            $table->json('tie_breakers')->nullable()->after('loss_points');
            $table->time('schedule_start_time')->nullable()->after('schedule');
            $table->time('schedule_end_time')->nullable()->after('schedule_start_time');
            $table->unsignedSmallInteger('match_duration_minutes')->default(60)->after('schedule_end_time');
            $table->unsignedSmallInteger('minimum_rest_minutes')->default(30)->after('match_duration_minutes');
            $table->json('schedule_venues')->nullable()->after('minimum_rest_minutes');
            $table->timestamp('qualification_finalized_at')->nullable()->after('playoff_qualifiers');
            $table->foreignId('champion_team_id')
                ->nullable()
                ->after('qualification_finalized_at')
                ->constrained('sport_teams')
                ->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('sport_events', function (Blueprint $table) {
            $table->dropConstrainedForeignId('champion_team_id');
            $table->dropColumn([
                'tie_breakers',
                'schedule_start_time',
                'schedule_end_time',
                'match_duration_minutes',
                'minimum_rest_minutes',
                'schedule_venues',
                'qualification_finalized_at',
            ]);
        });
    }
};
