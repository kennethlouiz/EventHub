<?php

use App\Models\Event;
use App\Models\SportEvent;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        SportEvent::query()
            ->whereIn('sport_type', ['Basketball', "Basketball (Men's)", "Basketball (Women's)"])
            ->whereHas('event', fn ($query) => $query->where('competition_ruleset', Event::RULESET_CSPC_INTRAMURALS_2025))
            ->whereDoesntHave('matches')
            ->whereNull('champion_team_id')
            ->whereNull('qualification_finalized_at')
            ->update(['bracket_format' => 'double_elimination', 'has_third_place_match' => false]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Existing formats and brackets are retained when rolling back this data alignment.
    }
};
