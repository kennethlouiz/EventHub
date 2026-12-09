<?php

namespace App\Support;

use App\Models\SportEvent;

/** Convert legacy split racket categories to department team ties without migrating played matches. */
class BadmintonTeamTieConverter
{
    /**
     * Split racket events that collapse into one team tie per gender.
     *
     * @return list<array{splits: list<string>, events: list<array{sport_type: string, minutes: int, venue: string}>}>
     */
    public static function families(): array
    {
        return [
            [
                'splits' => [
                    "Badminton (Men's Singles)",
                    "Badminton (Men's Singles A)",
                    "Badminton (Men's Singles B)",
                    "Badminton (Men's Doubles)",
                    "Badminton (Women's Singles)",
                    "Badminton (Women's Singles A)",
                    "Badminton (Women's Singles B)",
                    "Badminton (Women's Doubles)",
                    'Badminton (Mixed Doubles)',
                ],
                'events' => [
                    ['sport_type' => "Badminton (Men's)", 'minutes' => 45, 'venue' => 'CSPC Gymnasium'],
                    ['sport_type' => "Badminton (Women's)", 'minutes' => 45, 'venue' => 'CSPC Gymnasium'],
                ],
            ],
            [
                'splits' => [
                    "Table Tennis (Men's Singles)",
                    "Table Tennis (Men's Singles A)",
                    "Table Tennis (Men's Singles B)",
                    "Table Tennis (Men's Doubles)",
                    "Table Tennis (Women's Singles)",
                    "Table Tennis (Women's Singles A)",
                    "Table Tennis (Women's Singles B)",
                    "Table Tennis (Women's Doubles)",
                    'Table Tennis (Mixed Doubles)',
                ],
                'events' => [
                    ['sport_type' => "Table Tennis (Men's)", 'minutes' => 30, 'venue' => 'CSPC Duran Hall'],
                    ['sport_type' => "Table Tennis (Women's)", 'minutes' => 30, 'venue' => 'CSPC Duran Hall'],
                ],
            ],
            [
                'splits' => [
                    "Lawn Tennis (Men's Singles)",
                    "Lawn Tennis (Men's Singles A)",
                    "Lawn Tennis (Men's Singles B)",
                    "Lawn Tennis (Men's Doubles)",
                    "Lawn Tennis (Women's Singles)",
                    "Lawn Tennis (Women's Singles A)",
                    "Lawn Tennis (Women's Singles B)",
                    "Lawn Tennis (Women's Doubles)",
                ],
                'events' => [
                    ['sport_type' => "Lawn Tennis (Men's)", 'minutes' => 60, 'venue' => 'NCPS'],
                    ['sport_type' => "Lawn Tennis (Women's)", 'minutes' => 60, 'venue' => 'NCPS'],
                ],
            ],
        ];
    }

    /**
     * Delete split racket categories with no matches and ensure team events per gender.
     * Existing team-event configuration is preserved by firstOrCreate; roster
     * provisioning may add placeholders. This method has no transaction of its own
     * and considers match existence, not whether the category has roster entries.
     */
    public static function collapseEmptySplitEvents(): void
    {
        foreach (self::families() as $family) {
            $eventIds = SportEvent::query()
                ->whereIn('sport_type', $family['splits'])
                ->pluck('event_id')
                ->unique();

            foreach ($eventIds as $eventId) {
                SportEvent::query()
                    ->where('event_id', $eventId)
                    ->whereIn('sport_type', $family['splits'])
                    ->each(function (SportEvent $sportEvent): void {
                        if ($sportEvent->matches()->exists()) {
                            return;
                        }

                        $sportEvent->delete();
                    });

                foreach ($family['events'] as $event) {
                    $sportEvent = SportEvent::query()->firstOrCreate(
                        [
                            'event_id' => $eventId,
                            'sport_type' => $event['sport_type'],
                        ],
                        [
                            'format' => 'team',
                            'bracket_format' => 'double_elimination',
                            'has_third_place_match' => false,
                            'allow_draws' => false,
                            'match_duration_minutes' => $event['minutes'],
                            'sport_venue' => $event['venue'],
                        ],
                    );

                    DeclaredTeamRosterService::provisionTeamsForSport($sportEvent);
                }
            }
        }
    }
}
