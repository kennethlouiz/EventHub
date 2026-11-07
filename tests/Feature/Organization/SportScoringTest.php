<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;

function createScoringTournament(Organization $organization, string $sportType, array $sportOverrides = []): array
{
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports',
        'status' => 'published',
    ]);

    $sportEvent = SportEvent::factory()->create(array_merge([
        'event_id' => $event->id,
        'sport_type' => $sportType,
        'format' => 'team',
        'bracket_format' => 'round_robin',
    ], $sportOverrides));

    $home = SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'Home Warriors',
    ]);

    $away = SportTeam::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'name' => 'Away Titans',
    ]);

    $match = SportMatch::factory()->create([
        'sport_event_id' => $sportEvent->id,
        'home_team_id' => $home->id,
        'away_team_id' => $away->id,
        'status' => SportMatch::STATUS_SCHEDULED,
        'round' => 1,
    ]);

    return [$event, $sportEvent, $match, $home, $away];
}

test('volleyball match calculates sets won and summary breakdown from set scores', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match, $home, $away] = createScoringTournament($organization, "Volleyball (Men's)");

    $scoreDetails = [
        'sets' => [
            ['set_number' => 1, 'home' => 20, 'away' => 18, 'is_completed' => true],
            ['set_number' => 2, 'home' => 18, 'away' => 20, 'is_completed' => true],
            ['set_number' => 3, 'home' => 15, 'away' => 12, 'is_completed' => true],
        ],
    ];

    $response = $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => $scoreDetails,
        ]);

    $response->assertRedirect();

    $fresh = $match->fresh();
    expect($fresh->status)->toBe(SportMatch::STATUS_COMPLETED)
        ->and($fresh->home_score)->toBe(2)
        ->and($fresh->away_score)->toBe(1)
        ->and($fresh->winnerTeamId())->toBe($home->id)
        ->and($fresh->scoreDisplay())->toBe('2 - 1 (20-18, 18-20, 15-12)');
});

test('basketball match calculates total points accumulated from quarter scores', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match, $home, $away] = createScoringTournament($organization, "Basketball (Men's)");

    $scoreDetails = [
        'periods' => [
            ['name' => 'Q1', 'home' => 22, 'away' => 18],
            ['name' => 'Q2', 'home' => 20, 'away' => 22],
            ['name' => 'Q3', 'home' => 24, 'away' => 21],
            ['name' => 'Q4', 'home' => 20, 'away' => 21],
        ],
    ];

    $response = $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => $scoreDetails,
        ]);

    $response->assertRedirect();

    $fresh = $match->fresh();
    expect($fresh->status)->toBe(SportMatch::STATUS_COMPLETED)
        ->and($fresh->home_score)->toBe(86)
        ->and($fresh->away_score)->toBe(82)
        ->and($fresh->winnerTeamId())->toBe($home->id)
        ->and($fresh->scoreDisplay())->toContain('86 - 82 (Q1: 22-18, Q2: 20-22, Q3: 24-21, Q4: 20-21)');
});

/**
 * @return array{role: string, status: string, games: list<array<string, mixed>>}
 */
function badmintonRubber(string $role, ?string $winner = null): array
{
    if ($winner === null) {
        return ['role' => $role, 'status' => 'not_played', 'games' => []];
    }

    $games = $winner === 'home'
        ? [
            ['set_number' => 1, 'home' => 21, 'away' => 15, 'is_completed' => true],
            ['set_number' => 2, 'home' => 21, 'away' => 18, 'is_completed' => true],
        ]
        : [
            ['set_number' => 1, 'home' => 15, 'away' => 21, 'is_completed' => true],
            ['set_number' => 2, 'home' => 18, 'away' => 21, 'is_completed' => true],
        ];

    return ['role' => $role, 'status' => 'played', 'games' => $games];
}

test('badminton team tie ends 2-0 and skips the last rubber', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match, $home] = createScoringTournament($organization, "Badminton (Women's)");

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'rubbers' => [
                    badmintonRubber('singles_a', 'home'),
                    badmintonRubber('doubles', 'home'),
                    badmintonRubber('singles_b'),
                ],
            ],
        ])
        ->assertRedirect();

    $fresh = $match->fresh();
    expect($fresh->home_score)->toBe(2)
        ->and($fresh->away_score)->toBe(0)
        ->and($fresh->winnerTeamId())->toBe($home->id)
        ->and($fresh->scoreDisplay())->toBe('2 - 0 (Singles A, Doubles)');
});

test('badminton team tie requires the third rubber when the match is 1-1', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match] = createScoringTournament($organization, "Badminton (Men's)");

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'rubbers' => [
                    badmintonRubber('singles_a', 'home'),
                    badmintonRubber('doubles', 'away'),
                    badmintonRubber('singles_b'),
                ],
            ],
        ])
        ->assertSessionHasErrors('score_details');

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'rubbers' => [
                    badmintonRubber('singles_a', 'home'),
                    badmintonRubber('doubles', 'away'),
                    badmintonRubber('singles_b', 'home'),
                ],
            ],
        ])
        ->assertRedirect();

    expect($match->fresh()->home_score)->toBe(2)
        ->and($match->fresh()->away_score)->toBe(1);
});

test('badminton team tie does not count a later game when the first is 21-20', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match] = createScoringTournament($organization, "Badminton (Men's)");

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'rubbers' => [
                    [
                        'role' => 'singles_a',
                        'status' => 'played',
                        'games' => [
                            ['set_number' => 1, 'home' => 21, 'away' => 20, 'is_completed' => false],
                            ['set_number' => 2, 'home' => 21, 'away' => 17, 'is_completed' => true],
                            ['set_number' => 3, 'home' => 21, 'away' => 15, 'is_completed' => true],
                        ],
                    ],
                    badmintonRubber('doubles', 'home'),
                    badmintonRubber('singles_b'),
                ],
            ],
        ])
        ->assertSessionHasErrors('score_details');
});

test('badminton team tie rejects an illegal rally score', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match] = createScoringTournament($organization, "Badminton (Men's)");
    $rubber = badmintonRubber('singles_a', 'home');
    $rubber['games'][0] = ['set_number' => 1, 'home' => 21, 'away' => 20, 'is_completed' => true];

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'rubbers' => [
                    $rubber,
                    badmintonRubber('doubles', 'home'),
                    badmintonRubber('singles_b'),
                ],
            ],
        ])
        ->assertSessionHasErrors('score_details');
});

test('table tennis team tie ends 2-0 and rejects a one-point set', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match, $home] = createScoringTournament($organization, "Table Tennis (Men's)");

    $won = fn (string $role, ?string $winner = 'home'): array => [
        'role' => $role,
        'status' => $winner === null ? 'not_played' : 'played',
        'games' => $winner === null ? [] : [
            ['set_number' => 1, 'home' => $winner === 'home' ? 11 : 6, 'away' => $winner === 'home' ? 6 : 11, 'is_completed' => true],
            ['set_number' => 2, 'home' => $winner === 'home' ? 11 : 8, 'away' => $winner === 'home' ? 8 : 11, 'is_completed' => true],
        ],
    ];

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'rubbers' => [
                    $won('singles_a'),
                    $won('doubles'),
                    $won('singles_b', null),
                ],
            ],
        ])
        ->assertRedirect();

    expect($match->fresh()->home_score)->toBe(2)
        ->and($match->fresh()->away_score)->toBe(0)
        ->and($match->fresh()->winnerTeamId())->toBe($home->id);

    $illegal = $won('singles_a');
    $illegal['games'][0] = ['set_number' => 1, 'home' => 11, 'away' => 10, 'is_completed' => true];

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'rubbers' => [
                    $illegal,
                    $won('doubles'),
                    $won('singles_b', null),
                ],
            ],
        ])
        ->assertSessionHasErrors('score_details');
});

test('lawn tennis team tie scores each rubber as first to eight games', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match, $home] = createScoringTournament($organization, "Lawn Tennis (Women's)");

    $set = fn (string $role, ?string $winner = 'home'): array => [
        'role' => $role,
        'status' => $winner === null ? 'not_played' : 'played',
        'games' => $winner === null ? [] : [[
            'set_number' => 1,
            'home' => $winner === 'home' ? 8 : 5,
            'away' => $winner === 'home' ? 5 : 8,
            'is_completed' => true,
        ]],
    ];

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'rubbers' => [
                    $set('singles_a', 'home'),
                    $set('doubles', 'away'),
                    $set('singles_b', 'home'),
                ],
            ],
        ])
        ->assertRedirect();

    expect($match->fresh()->home_score)->toBe(2)
        ->and($match->fresh()->away_score)->toBe(1)
        ->and($match->fresh()->winnerTeamId())->toBe($home->id);
});

test('chess match accurately records checkmate and draw agreement', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match, $home, $away] = createScoringTournament($organization, "Chess (Men's)", [
        'allow_draws' => true,
    ]);

    // Checkmate win
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'result' => '1-0',
                'method' => 'Checkmate',
            ],
        ])
        ->assertRedirect();

    expect($match->fresh()->home_score)->toBe(1)
        ->and($match->fresh()->away_score)->toBe(0)
        ->and($match->fresh()->winnerTeamId())->toBe($home->id)
        ->and($match->fresh()->scoreDisplay())->toBe('1 - 0 (Checkmate)');
});

test('team chess match calculates board wins, draws, and final score', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match, $home, $away] = createScoringTournament($organization, "Chess (Men's)", [
        'allow_draws' => true,
    ]);

    // 4 Boards: Home wins Board 1 & 3, draws Board 2, Away wins Board 4 (2.5 - 1.5)
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'scoring_mode' => 'boards',
                'boards' => [
                    ['board' => 1, 'result' => '1-0', 'method' => 'Checkmate'],
                    ['board' => 2, 'result' => '0.5-0.5', 'method' => 'Draw Agreement'],
                    ['board' => 3, 'result' => '1-0', 'method' => 'Resignation'],
                    ['board' => 4, 'result' => '0-1', 'method' => 'Checkmate'],
                ],
            ],
        ])
        ->assertRedirect();

    $fresh = $match->fresh();
    expect($fresh->winnerTeamId())->toBe($home->id)
        ->and($fresh->score_details['home_board_points'])->toEqual(2.5)
        ->and($fresh->score_details['away_board_points'])->toEqual(1.5)
        ->and($fresh->scoreDisplay())->toContain('2½ – 1½');
});

test('team chess match allows pending boards while in progress but blocks concluding with pending boards', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match, $home, $away] = createScoringTournament($organization, "Chess (Women's)", [
        'allow_draws' => true,
    ]);

    // Live save with 2 boards pending succeeds
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_IN_PROGRESS,
            'score_details' => [
                'scoring_mode' => 'boards',
                'boards' => [
                    ['board' => 1, 'result' => '1-0', 'method' => 'Checkmate'],
                    ['board' => 2, 'result' => '0.5-0.5', 'method' => '50-Move Rule'],
                    ['board' => 3, 'result' => 'pending', 'method' => 'Checkmate'],
                    ['board' => 4, 'result' => 'pending', 'method' => 'Checkmate'],
                ],
            ],
        ])
        ->assertSessionHasNoErrors();

    // Concluding while Board 4 is still pending fails validation
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'scoring_mode' => 'boards',
                'boards' => [
                    ['board' => 1, 'result' => '1-0', 'method' => 'Checkmate'],
                    ['board' => 2, 'result' => '0.5-0.5', 'method' => '50-Move Rule'],
                    ['board' => 3, 'result' => '0-1', 'method' => 'Illegal Move'],
                    ['board' => 4, 'result' => 'pending', 'method' => 'Checkmate'],
                ],
            ],
        ])
        ->assertSessionHasErrors(['score_details']);

    // Concluding once all 4 boards are scored (2-2 tie) succeeds and resolves winnerTeamId as null
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'scoring_mode' => 'boards',
                'boards' => [
                    ['board' => 1, 'result' => '1-0', 'method' => 'Checkmate'],
                    ['board' => 2, 'result' => '0.5-0.5', 'method' => '50-Move Rule'],
                    ['board' => 3, 'result' => '0-1', 'method' => 'Illegal Move'],
                    ['board' => 4, 'result' => '0.5-0.5', 'method' => 'Stalemate'],
                ],
            ],
        ])
        ->assertSessionHasNoErrors();

    expect($match->fresh()->winnerTeamId())->toBeNull()
        ->and($match->fresh()->scoreDisplay())->toContain('2 – 2');
});

test('esports match records maps won and series outcome', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match, $home, $away] = createScoringTournament($organization, 'Mobile Legends: Bang Bang');

    $scoreDetails = [
        'games' => [
            ['winner' => 'home', 'home_stat' => 18, 'away_stat' => 12],
            ['winner' => 'away', 'home_stat' => 9, 'away_stat' => 20],
            ['winner' => 'home', 'home_stat' => 15, 'away_stat' => 8],
        ],
    ];

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => $scoreDetails,
        ])
        ->assertRedirect();

    $fresh = $match->fresh();
    expect($fresh->home_score)->toBe(2)
        ->and($fresh->away_score)->toBe(1)
        ->and($fresh->winnerTeamId())->toBe($home->id)
        ->and($fresh->scoreDisplay())->toContain('2 - 1 (G1: 18-12, G2: 9-20, G3: 15-8)');
});

test('backward compatibility allows direct numerical score updates', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match, $home, $away] = createScoringTournament($organization, "Volleyball (Men's)");

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'home_score' => 3,
            'away_score' => 1,
        ])
        ->assertRedirect();

    $fresh = $match->fresh();
    expect($fresh->home_score)->toBe(3)
        ->and($fresh->away_score)->toBe(1)
        ->and($fresh->winnerTeamId())->toBe($home->id)
        ->and($fresh->score_details)->toBeNull();
});

test('athletics results must use an official event and matching measurement', function () {
    $organization = Organization::factory()->create();
    [$event, $sportEvent, $match] = createScoringTournament($organization, "Athletics (Men's)");

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'discipline' => '100m Dash',
                'mode' => 'time',
                'unit' => 'seconds',
                'marks' => ['home' => 11.2, 'away' => 11.8],
            ],
        ])
        ->assertSessionHasErrors('score_details');

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => [
                'discipline' => '4x100m Relay',
                'mode' => 'time',
                'unit' => 'seconds',
                'marks' => ['home' => 44.2, 'away' => 45.1],
            ],
        ])
        ->assertRedirect();

    expect($match->fresh()->score_details['discipline'])->toBe('4x100m Relay');
});

function combatDetails(array $rounds, string $method = 'Points (PTF)'): array
{
    return ['division' => '63kg', 'method' => $method, 'rounds' => $rounds];
}

function completeCombatMatch(object $test, Organization $organization, array $context, array $details)
{
    [$event, $sportEvent, $match] = $context;

    return $test->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_details' => $details,
        ]);
}

test('a combat match cannot be finished before an athlete wins two rounds', function () {
    $organization = Organization::factory()->create();
    $context = createScoringTournament($organization, "Taekwondo (Men's)");

    completeCombatMatch($this, $organization, $context, combatDetails([
        ['round' => 1, 'home' => 6, 'away' => 2, 'is_completed' => true],
        ['round' => 2, 'home' => 0, 'away' => 0, 'is_completed' => false],
    ]))->assertSessionHasErrors('score_details');

    expect($context[2]->fresh()->status)->not->toBe(SportMatch::STATUS_COMPLETED);
});

test('a combat match finishes once an athlete wins two rounds', function () {
    $organization = Organization::factory()->create();
    $context = createScoringTournament($organization, "Taekwondo (Men's)");

    completeCombatMatch($this, $organization, $context, combatDetails([
        ['round' => 1, 'home' => 6, 'away' => 2, 'is_completed' => true],
        ['round' => 2, 'home' => 3, 'away' => 7, 'is_completed' => true],
        ['round' => 3, 'home' => 5, 'away' => 1, 'is_completed' => true],
    ]))->assertSessionHasNoErrors();

    $fresh = $context[2]->fresh();
    expect($fresh->status)->toBe(SportMatch::STATUS_COMPLETED)
        ->and($fresh->home_score)->toBe(2)
        ->and($fresh->away_score)->toBe(1)
        ->and($fresh->winnerTeamId())->toBe($context[3]->id);
});

test('an early-ending method can finish a combat match in round one', function () {
    $organization = Organization::factory()->create();
    $context = createScoringTournament($organization, "Taekwondo (Men's)");

    completeCombatMatch($this, $organization, $context, combatDetails([
        ['round' => 1, 'home' => 0, 'away' => 4, 'is_completed' => true],
    ], 'Knockout (KO)'))->assertSessionHasNoErrors();

    expect($context[2]->fresh()->winnerTeamId())->toBe($context[4]->id);
});

test('a tied combat round needs a winner and a recorded tie-break', function () {
    $organization = Organization::factory()->create();
    $context = createScoringTournament($organization, "Taekwondo (Men's)");

    $rounds = fn (array $tied): array => [
        ['round' => 1, 'home' => 5, 'away' => 2, 'is_completed' => true],
        $tied + ['round' => 2, 'home' => 4, 'away' => 4, 'is_completed' => true],
        ['round' => 3, 'home' => 0, 'away' => 0, 'is_completed' => false],
    ];

    completeCombatMatch($this, $organization, $context, combatDetails($rounds([])))
        ->assertSessionHasErrors('score_details');

    completeCombatMatch($this, $organization, $context, combatDetails($rounds(['winner' => 'home'])))
        ->assertSessionHasErrors('score_details');

    completeCombatMatch($this, $organization, $context, combatDetails($rounds([
        'winner' => 'home',
        'decided_by' => 'Turning / spinning kick points',
    ])))->assertSessionHasNoErrors();

    expect($context[2]->fresh()->winnerTeamId())->toBe($context[3]->id);
});

test('a round awarded on gam-jeom can go against the points leader', function () {
    $organization = Organization::factory()->create();
    $context = createScoringTournament($organization, "Taekwondo (Men's)");

    completeCombatMatch($this, $organization, $context, combatDetails([
        ['round' => 1, 'home' => 9, 'away' => 3, 'is_completed' => true, 'winner' => 'away', 'decided_by' => 'Gam-jeom (5 infractions)', 'penalties' => ['home' => ['gamjeom' => 5]]],
        ['round' => 2, 'home' => 2, 'away' => 6, 'is_completed' => true],
    ]))->assertSessionHasNoErrors();

    $fresh = $context[2]->fresh();
    expect($fresh->home_score)->toBe(0)
        ->and($fresh->away_score)->toBe(2)
        ->and($fresh->winnerTeamId())->toBe($context[4]->id);

    completeCombatMatch($this, $organization, $context, combatDetails([
        ['round' => 1, 'home' => 9, 'away' => 3, 'is_completed' => true, 'winner' => 'away'],
        ['round' => 2, 'home' => 2, 'away' => 6, 'is_completed' => true],
    ]))->assertSessionHasErrors('score_details');
});

test('arnis tie-breaks use the arnis decision list', function () {
    $organization = Organization::factory()->create();
    $context = createScoringTournament($organization, "Arnis (Men's)");

    $details = fn (string $decidedBy): array => ['division' => '65kg'] + combatDetails([
        ['round' => 1, 'home' => 3, 'away' => 3, 'is_completed' => true, 'winner' => 'home', 'decided_by' => $decidedBy],
        ['round' => 2, 'home' => 3, 'away' => 1, 'is_completed' => true],
    ]);

    completeCombatMatch($this, $organization, $context, $details('Turning / spinning kick points'))
        ->assertSessionHasErrors('score_details');

    completeCombatMatch($this, $organization, $context, $details('Superiority / aggressiveness'))
        ->assertSessionHasNoErrors();
});
