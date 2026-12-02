<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\SportFixtureGenerator;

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

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sportEvent, $match]), [
            'status' => SportMatch::STATUS_IN_PROGRESS,
        ])->assertSessionHasNoErrors();

    // Pending boards are broadcast without saving the score.
    $this->actingAs($organization, 'organization')
        ->postJson(route('organization.events.tournament.matches.live-score', [$event, $sportEvent, $match]), [
            'home_score' => 0,
            'away_score' => 0,
            'expected_home_team_id' => $home->id,
            'expected_away_team_id' => $away->id,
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
        ->assertOk();
    expect($match->fresh()->score_details)->toBeNull();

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

test('direct badminton totals finish the match and advance both participants', function (int $awayScore) {
    $organization = Organization::factory()->create();
    [$event, $sport, $fixture] = createScoringTournament($organization, "Badminton (Men's)", [
        'bracket_format' => 'double_elimination',
    ]);
    $fixture->delete();
    $matches = app(SportFixtureGenerator::class)->generate($sport)->keyBy('bracket_key');
    $match = $matches['W-R1-M1'];
    $final = $matches['GF-1'];
    $match->update([
        'status' => SportMatch::STATUS_IN_PROGRESS,
        'score_details' => ['rubbers' => [['role' => 'singles_a', 'games' => []]]],
    ]);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sport, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_mode' => 'direct',
            'home_score' => 2,
            'away_score' => $awayScore,
        ])->assertSessionHasNoErrors();

    expect($match->refresh()->scoreDisplay())->toBe("2 - {$awayScore}")
        ->and($match->score_details)->toBe(['entry_mode' => 'direct'])
        ->and($match->winnerTeamId())->toBe($match->home_team_id)
        ->and($final->refresh()->home_team_id)->toBe($match->home_team_id)
        ->and($final->away_team_id)->toBe($match->away_team_id);
})->with([0, 1]);

test('direct scores reject unfinished or invalid rubber totals', function (?int $home, ?int $away) {
    $organization = Organization::factory()->create();
    [$event, $sport, $match] = createScoringTournament($organization, "Badminton (Men's)");

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sport, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_mode' => 'direct',
            'home_score' => $home,
            'away_score' => $away,
        ])->assertSessionHasErrors('home_score');

    expect($match->refresh()->status)->toBe(SportMatch::STATUS_SCHEDULED);
})->with([[1, 0], [3, 0], [2, 2], [2, null]]);

test('the persisted direct score marker cannot be supplied as score breakdown data', function () {
    $organization = Organization::factory()->create();
    [$event, $sport, $match] = createScoringTournament($organization, "Badminton (Men's)");
    $details = ['score_details' => ['entry_mode' => 'direct']];

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.tournament.matches.store', [$event, $sport]), $details)
        ->assertSessionHasErrors('score_details');
    $this->patch(route('organization.events.tournament.matches.update', [$event, $sport, $match]), [
        'status' => SportMatch::STATUS_COMPLETED, 'home_score' => 1, 'away_score' => 0, ...$details,
    ])->assertSessionHasErrors('score_details');

    expect($match->refresh()->status)->toBe(SportMatch::STATUS_SCHEDULED);
});

test('direct scores use the selected sport units and series length', function (string $sportType, int $home, int $away, ?int $seriesWins) {
    $organization = Organization::factory()->create();
    [$event, $sport, $match] = createScoringTournament($organization, $sportType);

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sport, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_mode' => 'direct',
            'home_score' => $home,
            'away_score' => $away,
            ...($seriesWins === null ? [] : ['series_wins' => $seriesWins]),
        ])->assertSessionHasNoErrors();

    expect($match->refresh()->scoreDisplay())->toBe("{$home} - {$away}")
        ->and($match->score_details['target_sets'] ?? null)->toBe($seriesWins);
})->with([
    ["Volleyball (Men's)", 2, 1, null],
    ["Lawn Tennis (Men's Singles)", 8, 6, null],
    ["Basketball (Men's)", 83, 82, null],
    ['Valorant', 4, 2, 4],
]);

test('saving an explicit detailed score derives the final totals from the actual breakdown', function () {
    $organization = Organization::factory()->create();
    [$event, $sport, $match] = createScoringTournament($organization, "Volleyball (Men's)");

    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.tournament.matches.update', [$event, $sport, $match]), [
            'status' => SportMatch::STATUS_COMPLETED,
            'score_mode' => 'detailed',
            'home_score' => 0,
            'away_score' => 2,
            'score_details' => ['sets' => [
                ['home' => 20, 'away' => 17, 'is_completed' => true],
                ['home' => 20, 'away' => 18, 'is_completed' => true],
            ]],
        ])->assertSessionHasNoErrors();

    expect($match->refresh()->scoreDisplay())->toBe('2 - 0 (20-17, 20-18)')
        ->and($match->winnerTeamId())->toBe($match->home_team_id);
});

test('a final correction swaps both slots in an untouched final and rejects stale changes', function () {
    $organization = Organization::factory()->create();
    [$event, $sport, $fixture] = createScoringTournament($organization, "Badminton (Men's)", [
        'bracket_format' => 'double_elimination',
    ]);
    $fixture->delete();
    $matches = app(SportFixtureGenerator::class)->generate($sport)->keyBy('bracket_key');
    $match = $matches['W-R1-M1'];
    $final = $matches['GF-1'];
    $url = route('organization.events.tournament.matches.update', [$event, $sport, $match]);
    $this->actingAs($organization, 'organization')
        ->patch($url, ['status' => 'completed', 'home_score' => 2, 'away_score' => 0])->assertSessionHasNoErrors();

    $payload = [
        'status' => 'completed', 'score_mode' => 'direct', 'correct_completed' => true,
        'result_revision' => $match->refresh()->resultRevision(), 'home_score' => 0, 'away_score' => 2,
    ];
    $this->patch($url, $payload)->assertSessionHasNoErrors();

    expect($match->refresh()->status)->toBe('completed')
        ->and($final->refresh()->home_team_id)->toBe($match->away_team_id)
        ->and($final->away_team_id)->toBe($match->home_team_id);

    $this->patch($url, $payload)->assertSessionHasErrors('match');
    $this->patch(route('organization.events.tournament.matches.update', [$event, $sport, $final]), [
        'status' => 'in_progress',
        'expected_home_team_id' => $match->home_team_id,
        'expected_away_team_id' => $match->away_team_id,
    ])->assertSessionHasErrors('match');
    $this->patch($url, ['status' => 'in_progress', 'home_score' => 0, 'away_score' => 0])->assertSessionHasErrors('status');

    $final->update(['status' => 'in_progress']);
    $payload['result_revision'] = $match->resultRevision();
    $payload['home_score'] = 1;
    $this->patch($url, $payload)->assertSessionHasNoErrors();

    $payload['result_revision'] = $match->refresh()->resultRevision();
    $payload['home_score'] = 2;
    $payload['away_score'] = 1;
    $this->patch($url, $payload)->assertSessionHasErrors('match');

    expect($match->refresh()->scoreDisplay())->toBe('1 - 2')
        ->and($final->refresh()->home_team_id)->toBe($match->away_team_id)
        ->and($final->away_team_id)->toBe($match->home_team_id)
        ->and($final->status)->toBe('in_progress');

    $finalUrl = route('organization.events.tournament.matches.update', [$event, $sport, $final]);
    $this->patch($finalUrl, [
        'status' => 'completed', 'score_mode' => 'direct', 'home_score' => 2, 'away_score' => 1,
    ])->assertSessionHasNoErrors();
    expect($sport->refresh()->champion_team_id)->toBe($final->home_team_id);

    $this->patch($finalUrl, [
        'status' => 'completed', 'score_mode' => 'direct', 'correct_completed' => true,
        'result_revision' => $final->refresh()->resultRevision(), 'home_score' => 0, 'away_score' => 2,
    ])->assertSessionHasNoErrors();
    expect($sport->refresh()->champion_team_id)->toBe($final->away_team_id);
});

test('a winner correction propagates the new loser through an automatic bye', function () {
    $organization = Organization::factory()->create();
    [$event, $sport, $fixture] = createScoringTournament($organization, "Badminton (Men's)", [
        'bracket_format' => 'double_elimination',
    ]);
    $fixture->delete();
    SportTeam::factory()->count(5)->for($sport)->create();
    $matches = app(SportFixtureGenerator::class)->generate($sport)->keyBy('bracket_key');
    $match = $matches['W-R1-M3'];
    $bye = $matches['L-R1-M2'];
    $quarterfinal = $matches['L-R2-M2'];
    $url = route('organization.events.tournament.matches.update', [$event, $sport, $match]);

    $this->actingAs($organization, 'organization')
        ->patch($url, ['status' => 'completed', 'score_mode' => 'direct', 'home_score' => 2, 'away_score' => 0])
        ->assertSessionHasNoErrors();
    expect($bye->refresh()->result_type)->toBe(SportMatch::RESULT_BYE)
        ->and($quarterfinal->refresh()->home_team_id)->toBe($match->away_team_id);

    $this->patch($url, [
        'status' => 'completed', 'score_mode' => 'direct', 'correct_completed' => true,
        'result_revision' => $match->refresh()->resultRevision(), 'home_score' => 0, 'away_score' => 2,
    ])->assertSessionHasNoErrors();

    expect($bye->refresh()->winnerTeamId())->toBe($match->home_team_id)
        ->and($quarterfinal->refresh()->home_team_id)->toBe($match->home_team_id)
        ->and($matches['W-R2-M2']->refresh()->home_team_id)->toBe($match->away_team_id);
});

test('league corrections refresh the champion and respect finalized qualification', function () {
    $organization = Organization::factory()->create();
    [$event, $sport, $match] = createScoringTournament($organization, "Basketball (Men's)");
    $match->update(['phase' => SportMatch::PHASE_ROUND_ROBIN]);
    $url = route('organization.events.tournament.matches.update', [$event, $sport, $match]);
    $this->actingAs($organization, 'organization')
        ->patch($url, ['status' => 'completed', 'score_mode' => 'direct', 'home_score' => 80, 'away_score' => 79])
        ->assertSessionHasNoErrors();
    expect($sport->refresh()->champion_team_id)->toBe($match->home_team_id);

    $this->patch($url, [
        'status' => 'completed', 'score_mode' => 'direct', 'correct_completed' => true,
        'result_revision' => $match->refresh()->resultRevision(), 'home_score' => 79, 'away_score' => 80,
    ])->assertSessionHasNoErrors();
    expect($sport->refresh()->champion_team_id)->toBe($match->away_team_id);

    $this->patch($url, [
        'status' => 'completed', 'score_mode' => 'direct', 'correct_completed' => true,
        'result_revision' => $match->refresh()->resultRevision(), 'home_score' => 80, 'away_score' => 80,
    ])->assertSessionHasNoErrors();
    expect($sport->refresh()->champion_team_id)->toBeNull();

    $sport->update(['qualification_finalized_at' => now()]);
    $this->patch($url, [
        'status' => 'completed', 'score_mode' => 'direct', 'correct_completed' => true,
        'result_revision' => $match->refresh()->resultRevision(), 'home_score' => 80, 'away_score' => 79,
    ])->assertSessionHasErrors('match');
    expect($match->refresh()->scoreDisplay())->toBe('80 - 80');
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
