<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $this->updatePhase('round_robin', 'round_robin');
        $this->updatePhase('single_elimination', 'winners_bracket');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('sport_matches')
            ->whereIn('phase', ['round_robin', 'winners_bracket'])
            ->update(['phase' => 'main']);
    }

    private function updatePhase(string $bracketFormat, string $phase): void
    {
        DB::table('sport_matches')
            ->where('phase', 'main')
            ->whereIn(
                'sport_event_id',
                DB::table('sport_events')
                    ->select('id')
                    ->where('bracket_format', $bracketFormat),
            )
            ->update(['phase' => $phase]);
    }
};
