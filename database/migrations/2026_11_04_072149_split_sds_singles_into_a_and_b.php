<?php

use App\Models\SportEvent;
use App\Support\DeclaredTeamRosterService;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Rename each combined singles event to Singles A and add a Singles B event.
     */
    public function up(): void
    {
        $createdIds = [];

        DB::transaction(function () use (&$createdIds): void {
            foreach ($this->splits() as $legacy => [$singlesA, $singlesB]) {
                SportEvent::query()
                    ->where('sport_type', $legacy)
                    ->each(function (SportEvent $sportEvent) use ($singlesA): void {
                        $alreadyHasA = SportEvent::query()
                            ->where('event_id', $sportEvent->event_id)
                            ->where('sport_type', $singlesA)
                            ->exists();

                        if (! $alreadyHasA) {
                            $sportEvent->update(['sport_type' => $singlesA]);
                        }
                    });

                SportEvent::query()
                    ->where('sport_type', $singlesA)
                    ->each(function (SportEvent $source) use ($singlesB, &$createdIds): void {
                        $alreadyHasB = SportEvent::query()
                            ->where('event_id', $source->event_id)
                            ->where('sport_type', $singlesB)
                            ->exists();

                        if ($alreadyHasB) {
                            return;
                        }

                        $copy = $source->replicate([
                            'champion_team_id',
                            'qualification_finalized_at',
                            'locked_disciplines',
                        ]);
                        $copy->sport_type = $singlesB;
                        $copy->champion_team_id = null;
                        $copy->qualification_finalized_at = null;
                        $copy->locked_disciplines = null;
                        $copy->save();

                        $createdIds[] = $copy->id;
                    });
            }

            if ($createdIds === []) {
                return;
            }

            SportEvent::query()
                ->whereIn('id', $createdIds)
                ->each(function (SportEvent $sportEvent): void {
                    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);
                });
        });
    }

    /**
     * Remove Singles B events and restore the combined singles name.
     */
    public function down(): void
    {
        DB::transaction(function (): void {
            foreach ($this->splits() as $legacy => [$singlesA, $singlesB]) {
                SportEvent::query()
                    ->where('sport_type', $singlesB)
                    ->each(function (SportEvent $sportEvent): void {
                        $sportEvent->delete();
                    });

                SportEvent::query()
                    ->where('sport_type', $singlesA)
                    ->each(function (SportEvent $sportEvent) use ($legacy): void {
                        $legacyStillExists = SportEvent::query()
                            ->where('event_id', $sportEvent->event_id)
                            ->where('sport_type', $legacy)
                            ->exists();

                        if (! $legacyStillExists) {
                            $sportEvent->update(['sport_type' => $legacy]);
                        }
                    });
            }
        });
    }

    /**
     * @return array<string, array{0: string, 1: string}>
     */
    private function splits(): array
    {
        return [
            "Badminton (Men's Singles)" => ["Badminton (Men's Singles A)", "Badminton (Men's Singles B)"],
            "Badminton (Women's Singles)" => ["Badminton (Women's Singles A)", "Badminton (Women's Singles B)"],
            "Table Tennis (Men's Singles)" => ["Table Tennis (Men's Singles A)", "Table Tennis (Men's Singles B)"],
            "Table Tennis (Women's Singles)" => ["Table Tennis (Women's Singles A)", "Table Tennis (Women's Singles B)"],
            "Lawn Tennis (Men's Singles)" => ["Lawn Tennis (Men's Singles A)", "Lawn Tennis (Men's Singles B)"],
            "Lawn Tennis (Women's Singles)" => ["Lawn Tennis (Women's Singles A)", "Lawn Tennis (Women's Singles B)"],
        ];
    }
};
