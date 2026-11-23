<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\CspcIntramuralsRules;
use App\Support\SportScheduleConflictValidator;
use App\Support\SportScoring\SportScoringEngine;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateSportMatchRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var SportEvent $sportEvent */
        $sportEvent = $this->route('sportEvent');

        return [
            'home_team_id' => [
                'nullable',
                'integer',
                Rule::exists('sport_teams', 'id')->where('sport_event_id', $sportEvent->id),
            ],
            'away_team_id' => [
                'nullable',
                'integer',
                'different:home_team_id',
                Rule::exists('sport_teams', 'id')->where('sport_event_id', $sportEvent->id),
            ],
            'round' => ['nullable', 'integer', 'min:1', 'max:64'],
            'scheduled_at' => ['nullable', 'date'],
            'venue' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(SportMatch::STATUSES)],
            'home_score' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'away_score' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'result_type' => ['nullable', Rule::in([
                SportMatch::RESULT_NORMAL,
                SportMatch::RESULT_FORFEIT,
            ])],
            'awarded_winner_team_id' => [
                'nullable',
                'integer',
                Rule::exists('sport_teams', 'id')->where('sport_event_id', $sportEvent->id),
            ],
            'score_details' => ['nullable', 'array'],
        ];
    }

    /**
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }
                /** @var SportEvent $sportEvent */
                $sportEvent = $this->route('sportEvent');
                /** @var SportMatch $match */
                $match = $this->route('match');
                $status = $this->input('status', $match->status);
                $resultType = $this->input('result_type', $match->result_type);

                if ($match->isPlayoff()) {
                    foreach ([
                        'home_team_id' => $match->home_team_id,
                        'away_team_id' => $match->away_team_id,
                    ] as $field => $currentValue) {
                        if (
                            array_key_exists($field, $this->all())
                            && (string) $this->input($field) !== (string) $currentValue
                        ) {
                            $validator->errors()->add(
                                $field,
                                'Generated playoff participant slots cannot be changed.',
                            );
                        }
                    }
                }

                if ($match->status === SportMatch::STATUS_COMPLETED) {
                    foreach ([
                        'home_team_id' => $match->home_team_id,
                        'away_team_id' => $match->away_team_id,
                        'round' => $match->round,
                        'venue' => $match->venue,
                        'status' => $match->status,
                        'home_score' => $match->home_score,
                        'away_score' => $match->away_score,
                        'result_type' => $match->result_type,
                        'awarded_winner_team_id' => $match->awarded_winner_team_id,
                    ] as $field => $currentValue) {
                        if (
                            array_key_exists($field, $this->all())
                            && (string) $this->input($field) !== (string) $currentValue
                        ) {
                            $validator->errors()->add(
                                $field,
                                'Completed game results cannot be changed after advancement.',
                            );
                        }
                    }

                    $requestedScheduledAt = $this->input('scheduled_at');
                    $requestedTimestamp = $requestedScheduledAt === null
                        ? null
                        : CarbonImmutable::parse($requestedScheduledAt)->getTimestamp();

                    if (
                        array_key_exists('scheduled_at', $this->all())
                        && $requestedTimestamp !== $match->scheduled_at?->getTimestamp()
                    ) {
                        $validator->errors()->add(
                            'scheduled_at',
                            'Completed game schedules cannot be changed after advancement.',
                        );
                    }

                    if ($validator->errors()->isNotEmpty()) {
                        return;
                    }
                }

                $scheduleFields = ['home_team_id', 'away_team_id', 'scheduled_at', 'venue'];
                $checksSchedule = collect($scheduleFields)->contains(
                    fn (string $field): bool => array_key_exists($field, $this->all()),
                );
                $conflicts = $checksSchedule
                    ? app(SportScheduleConflictValidator::class)->conflicts(
                        $sportEvent,
                        array_key_exists('home_team_id', $this->all())
                            ? ($this->integer('home_team_id') ?: null)
                            : $match->home_team_id,
                        array_key_exists('away_team_id', $this->all())
                            ? ($this->integer('away_team_id') ?: null)
                            : $match->away_team_id,
                        array_key_exists('scheduled_at', $this->all())
                            ? $this->input('scheduled_at')
                            : $match->scheduled_at,
                        array_key_exists('venue', $this->all())
                            ? $this->input('venue')
                            : $match->venue,
                        $match->id,
                        enforceGamesStart: $this->filled('scheduled_at')
                            && CarbonImmutable::parse($this->input('scheduled_at'))->getTimestamp() !== $match->scheduled_at?->getTimestamp(),
                    )
                    : [];

                foreach ($conflicts as $conflict) {
                    $validator->errors()->add('scheduled_at', $conflict);
                }

                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                if ($status !== SportMatch::STATUS_COMPLETED) {
                    if ($resultType === SportMatch::RESULT_FORFEIT) {
                        $validator->errors()->add(
                            'result_type',
                            'A forfeit result must complete the game.',
                        );
                    }

                    return;
                }

                if ($resultType === SportMatch::RESULT_FORFEIT) {
                    $winnerId = $this->integer('awarded_winner_team_id');

                    if (! in_array($winnerId, [$match->home_team_id, $match->away_team_id], true)) {
                        $validator->errors()->add(
                            'awarded_winner_team_id',
                            'Select one of the match participants as the forfeit winner.',
                        );
                    }

                    return;
                }

                $homeScore = $this->input('home_score', $match->home_score);
                $awayScore = $this->input('away_score', $match->away_score);
                $scoreDetails = $this->input('score_details', $match->score_details);

                if (is_array($scoreDetails) && ! empty($scoreDetails)) {
                    if (is_array($match->score_details)) {
                        $scoreDetails = array_merge([
                            'discipline' => $match->score_details['discipline'] ?? null,
                            'division' => $match->score_details['division'] ?? null,
                            'mode' => $match->score_details['mode'] ?? null,
                        ], array_filter($scoreDetails, fn ($v) => $v !== null));
                    }

                    $this->validateScoreDetails($validator, $sportEvent, $scoreDetails);
                    if ($validator->errors()->isNotEmpty()) {
                        return;
                    }

                    $computed = app(SportScoringEngine::class)
                        ->computeSummary($sportEvent->sport_type, $scoreDetails, $homeScore, $awayScore);
                    if ($homeScore === null) {
                        $homeScore = $computed['home_score'];
                    }
                    if ($awayScore === null) {
                        $awayScore = $computed['away_score'];
                    }
                }

                if ($homeScore === null || $awayScore === null) {
                    $validator->errors()->add('home_score', 'Both scores are required to finish a game.');

                    return;
                }

                $isTie = isset($computed['winner_side'])
                    ? $computed['winner_side'] === 'draw'
                    : (int) $homeScore === (int) $awayScore;

                if (
                    (! $sportEvent->allow_draws
                        || $sportEvent->bracket_format === 'single_elimination'
                        || $match->isPlayoff())
                    && $isTie
                ) {
                    $validator->errors()->add('away_score', 'This game must have a winner.');
                }
            },
        ];
    }

    /**
     * @param  array<string, mixed>  $details
     */
    private function validateScoreDetails(
        Validator $validator,
        SportEvent $sportEvent,
        array $details,
    ): void {
        $engine = app(SportScoringEngine::class);
        $profile = $engine->resolveProfile($sportEvent->sport_type);
        $lower = strtolower($sportEvent->sport_type);

        if ($profile === SportScoringEngine::PROFILE_TEAM_TIE) {
            $this->validateTeamTie($validator, $sportEvent->sport_type, $details);

            return;
        }

        if ($profile === SportScoringEngine::PROFILE_SET_BASED) {
            $sets = $details['sets'] ?? null;
            if (! is_array($sets) || count($sets) > 3) {
                $validator->errors()->add('score_details', 'This match requires no more than three scored sets.');

                return;
            }

            foreach ($sets as $index => $set) {
                if (empty($set['is_completed'])) {
                    continue;
                }

                $home = (int) ($set['home'] ?? 0);
                $away = (int) ($set['away'] ?? 0);
                $target = str_contains($lower, 'volleyball')
                    ? ($index === 2 ? 15 : 20)
                    : (str_contains($lower, 'table tennis')
                        ? 11
                        : (str_contains($lower, 'sepak takraw') ? 15 : 21));
                $cap = str_contains($lower, 'badminton')
                    ? 30
                    : (str_contains($lower, 'sepak takraw') ? 17 : null);
                $leader = max($home, $away);
                $valid = $leader >= $target
                    && (abs($home - $away) >= 2 || ($cap !== null && $leader === $cap));

                if (! $valid) {
                    $validator->errors()->add('score_details', 'A completed set contains an invalid final score.');

                    return;
                }
            }
        }

        if ($profile === SportScoringEngine::PROFILE_TENNIS) {
            $home = (int) ($details['games']['home'] ?? 0);
            $away = (int) ($details['games']['away'] ?? 0);
            if (max($home, $away) !== 8 || $home === $away) {
                $validator->errors()->add('score_details', 'Lawn Tennis must finish when one side reaches eight games.');
            }
        }

        if ($profile === SportScoringEngine::PROFILE_CHESS) {
            if (array_key_exists('boards', $details)) {
                $boardSummary = SportScoringEngine::chessBoardPoints($details);
                $expectedBoards = $sportEvent->format === 'team' ? 4 : null;

                if (
                    $boardSummary === null
                    || ($expectedBoards !== null && $boardSummary['total_boards'] !== $expectedBoards)
                ) {
                    $validator->errors()->add('score_details', 'Team chess matches require results across all four boards.');

                    return;
                }

                if ($boardSummary['pending'] > 0) {
                    $validator->errors()->add('score_details', 'All chess boards must have a recorded result before concluding the match.');

                    return;
                }
            } else {
                $result = $details['result'] ?? null;
                if (! in_array($result, ['1-0', '0.5-0.5', '0-1'], true)) {
                    $validator->errors()->add('score_details', 'Select a valid chess game result before concluding the match.');

                    return;
                }
            }
        }

        if ($profile === SportScoringEngine::PROFILE_ESPORTS) {
            $target = (int) ($details['target_sets'] ?? 2);
            $games = $details['games'] ?? [];
            if ($target < 1 || $target > 4 || ! is_array($games) || count($games) > ($target * 2 - 1)) {
                $validator->errors()->add('score_details', 'Select a valid best-of-1, 3, 5, or 7 series.');

                return;
            }

            $homeWins = collect($games)->where('winner', 'home')->count();
            $awayWins = collect($games)->where('winner', 'away')->count();
            if (max($homeWins, $awayWins) !== $target) {
                $validator->errors()->add('score_details', 'The esports series winner has not reached the required wins.');
            }
        }

        if ($profile === SportScoringEngine::PROFILE_COMBAT) {
            $rounds = $details['rounds'] ?? [];
            $division = trim((string) ($details['division'] ?? ''));
            $allowedDivisions = CspcIntramuralsRules::weightDivisions($sportEvent->sport_type);
            if (
                $division === ''
                || ($allowedDivisions !== [] && ! in_array($division, $allowedDivisions, true))
                || ! is_array($rounds)
                || count($rounds) > 3
            ) {
                $validator->errors()->add('score_details', 'Combat results require an official weight division and no more than three rounds.');

                return;
            }

            $completedRounds = collect($rounds)->filter(fn (array $round): bool => ! empty($round['is_completed']));
            $tiebreaks = SportScoringEngine::combatTiebreakOptions($sportEvent->sport_type);

            foreach ($completedRounds as $round) {
                $home = (int) ($round['home'] ?? 0);
                $away = (int) ($round['away'] ?? 0);
                $leader = $home > $away ? 'home' : ($away > $home ? 'away' : null);
                $winner = SportScoringEngine::combatRoundWinner($round);

                if ($winner === null) {
                    $validator->errors()->add('score_details', 'A tied round needs a winner: record who won it and how it was decided.');

                    return;
                }

                if ($winner !== $leader && ! in_array($round['decided_by'] ?? null, $tiebreaks, true)) {
                    $validator->errors()->add('score_details', 'A round not won on points must say how it was decided.');

                    return;
                }
            }

            $method = (string) ($details['method'] ?? '');
            $roundsToWin = SportScoringEngine::COMBAT_ROUNDS_TO_WIN;
            $homeRounds = $completedRounds->filter(fn (array $round): bool => SportScoringEngine::combatRoundWinner($round) === 'home')->count();
            $awayRounds = $completedRounds->filter(fn (array $round): bool => SportScoringEngine::combatRoundWinner($round) === 'away')->count();

            if (
                ! in_array($method, SportScoringEngine::COMBAT_EARLY_END_METHODS, true)
                && max($homeRounds, $awayRounds) < $roundsToWin
            ) {
                $validator->errors()->add('score_details', "A best-of-three match needs one athlete to win {$roundsToWin} rounds before it can be finished.");
            }
        }

        if ($profile === SportScoringEngine::PROFILE_METRICS) {
            $mode = $details['mode'] ?? null;
            $discipline = trim((string) ($details['discipline'] ?? ''));
            $expectedMode = CspcIntramuralsRules::ATHLETICS_DISCIPLINES[$discipline] ?? null;
            $home = (float) ($details['marks']['home'] ?? 0);
            $away = (float) ($details['marks']['away'] ?? 0);
            if ($expectedMode === null || $mode !== $expectedMode || $home <= 0 || $away <= 0 || $home === $away) {
                $validator->errors()->add('score_details', 'Athletics results require an official event, two positive non-tied marks, and the matching measurement mode.');
            }
        }
    }

    /**
     * @param  array<string, mixed>  $details
     */
    private function validateTeamTie(Validator $validator, string $sportType, array $details): void
    {
        $rubbers = $details['rubbers'] ?? null;
        $expected = ['singles_a', 'doubles', 'singles_b'];
        $gamesToWin = str_contains(strtolower($sportType), 'lawn tennis') ? 1 : 2;

        if (! is_array($rubbers) || count($rubbers) !== 3) {
            $validator->errors()->add('score_details', 'This match has three rubbers: Singles, Doubles, then Singles.');

            return;
        }

        $homeRubbers = 0;
        $awayRubbers = 0;
        $decided = false;

        foreach ($rubbers as $index => $rubber) {
            if (! is_array($rubber) || ($rubber['role'] ?? null) !== $expected[$index]) {
                $validator->errors()->add('score_details', 'Play the rubbers in order: Singles, Doubles, then Singles.');

                return;
            }

            $status = $rubber['status'] ?? 'played';

            if ($decided) {
                if ($status !== 'not_played') {
                    $validator->errors()->add('score_details', 'The remaining rubber is not played once a department has won 2.');
                }

                continue;
            }

            if ($status === 'not_played') {
                $validator->errors()->add('score_details', 'Play the rubbers in order. The last rubber is required when the match is tied 1-1.');

                return;
            }

            $winner = $this->teamTieRubberWinner($validator, $sportType, $rubber['games'] ?? [], $gamesToWin);
            if ($winner === null) {
                return;
            }

            if ($winner === 'home') {
                $homeRubbers++;
            } else {
                $awayRubbers++;
            }

            $decided = $homeRubbers >= 2 || $awayRubbers >= 2;
        }

        if (! $decided) {
            $validator->errors()->add('score_details', 'One department must win 2 rubbers before the match can be finished.');
        }
    }

    private function teamTieRubberWinner(Validator $validator, string $sportType, mixed $games, int $gamesToWin): ?string
    {
        $maxGames = $gamesToWin === 1 ? 1 : 3;

        if (! is_array($games) || count($games) > $maxGames) {
            $validator->errors()->add('score_details', $gamesToWin === 1
                ? 'Each lawn tennis rubber is one set.'
                : 'Each rubber is a best of 3 games.');

            return null;
        }

        $homeGames = 0;
        $awayGames = 0;

        foreach ($games as $game) {
            if (! is_array($game)) {
                break;
            }

            if ($homeGames >= $gamesToWin || $awayGames >= $gamesToWin) {
                $validator->errors()->add('score_details', 'A rubber stops once it has a winner.');

                return null;
            }

            $home = (int) ($game['home'] ?? 0);
            $away = (int) ($game['away'] ?? 0);

            if (! empty($game['is_completed']) && ! $this->isLegalTeamTieGame($sportType, $home, $away)) {
                $validator->errors()->add('score_details', 'A completed game contains an invalid final score.');

                return null;
            }

            if (empty($game['is_completed']) || ! $this->isLegalTeamTieGame($sportType, $home, $away)) {
                break;
            }

            if ($home > $away) {
                $homeGames++;
            } else {
                $awayGames++;
            }
        }

        if ($homeGames >= $gamesToWin) {
            return 'home';
        }

        if ($awayGames >= $gamesToWin) {
            return 'away';
        }

        $validator->errors()->add('score_details', 'Each played rubber needs a winner.');

        return null;
    }

    private function isLegalTeamTieGame(string $sportType, int $home, int $away): bool
    {
        $lower = strtolower($sportType);
        $leader = max($home, $away);
        $trailer = min($home, $away);

        if ($home === $away) {
            return false;
        }

        if (str_contains($lower, 'lawn tennis')) {
            return $leader === 8;
        }

        if (str_contains($lower, 'table tennis')) {
            return $leader >= 11 && ($leader - $trailer) >= 2;
        }

        if ($leader < 21 || $leader > 30) {
            return false;
        }

        return $leader === 30 || ($leader - $trailer) >= 2;
    }
}
