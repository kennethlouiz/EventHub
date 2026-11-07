<?php

use App\Models\SportEvent;
use App\Models\SportTeam;
use App\Support\CspcIntramuralsRules;
use App\Support\DeclaredTeamRosterService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Align existing team Chess tournaments with FIDE/SCUAA Match Points (2/1/0),
     * Board-Point tie-breakers, and Board 1–4 lineup roles.
     */
    public function up(): void
    {
        if (! Schema::hasTable('sport_events') || ! Schema::hasTable('sport_teams')) {
            return;
        }

        SportEvent::query()
            ->where('format', 'team')
            ->whereRaw('LOWER(sport_type) LIKE ?', ['%chess%'])
            ->with('teams')
            ->chunkById(50, function ($sportEvents): void {
                foreach ($sportEvents as $sportEvent) {
                    $updates = [];

                    if ((int) $sportEvent->win_points === 3 && (int) $sportEvent->draw_points === 1 && (int) $sportEvent->loss_points === 0) {
                        $updates['win_points'] = 2;
                    }

                    if ($sportEvent->tie_breakers === null || $sportEvent->tie_breakers === SportEvent::TIE_BREAKERS) {
                        $updates['tie_breakers'] = CspcIntramuralsRules::CHESS_TIE_BREAKERS;
                    }

                    if ($updates !== []) {
                        $sportEvent->update($updates);
                    }

                    if (Schema::hasColumn('sport_team_members', 'lineup_role')) {
                        foreach ($sportEvent->teams as $team) {
                            /** @var SportTeam $team */
                            DeclaredTeamRosterService::assignChessBoardLineup($team);
                        }
                    }
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Data alignment migration; intentionally non-destructive on rollback.
    }
};

