<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\CspcIntramuralsRules;
use App\Support\SportScheduleConflictValidator;
use App\Support\SportScoring\SportScoringEngine;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Validator as ValidatorFactory;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Validate direct or detailed results against the sport scoring profile.
 *
 * After field validation, checks locked participants/match state and profile
 * rules including team ties. Completed-result correction uses the submitted
 * result revision; downstream advancement is handled by the controller/domain
 * workflow, not by client score summaries.
 */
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
            'score_mode' => ['sometimes', Rule::in([SportScoringEngine::ENTRY_DIRECT, SportScoringEngine::ENTRY_DETAILED])],
            'series_wins' => ['sometimes', 'integer', 'min:1', 'max:4'],
            'correct_completed' => ['sometimes', 'boolean'],
            'result_revision' => ['required_if:correct_completed,true', 'string', 'size:64'],
            'expected_home_team_id' => ['sometimes', 'integer'],
            'expected_away_team_id' => ['sometimes', 'integer'],
        ];
    }

    public function validateLockedMatch(SportEvent $sportEvent, SportMatch $match): void
    {
        $validator = ValidatorFactory::make($this->validated(), []);
        $validator->after(function (Validator $validator) use ($sportEvent, $match): void {
            $status = $this->input('status') ?? $match->status;
            $resultType = $this->input('result_type') ?? $match->result_type;
            $correcting = $this->boolean('correct_completed');
            $mode = $this->input('score_mode');
            $submittedDetails = $this->input('score_details');

            if (is_array($submittedDetails) && array_key_exists('entry_mode', $submittedDetails)) {
                $validator->errors()->add('score_details', 'Select the scoring mode separately from the score breakdown.');

                return;
            }

            if (($this->has('expected_home_team_id') && $this->integer('expected_home_team_id') !== $match->home_team_id)
                || ($this->has('expected_away_team_id') && $this->integer('expected_away_team_id') !== $match->away_team_id)) {
                $validator->errors()->add('match', 'The participants changed. Refresh the match before saving a score.');

                return;
            }

            $newParticipants = collect(['home_team_id', 'away_team_id'])
                ->filter(fn (string $field): bool => $this->filled($field) && $this->integer($field) !== $match->{$field})
                ->mapWithKeys(fn (string $field): array => [$field => $this->integer($field)]);

            if ($newParticipants->isNotEmpty()) {
                $eligible = $sportEvent->teams()->eligibleForMatchups()->whereKey($newParticipants->values()->all())->pluck('id');

                foreach ($newParticipants->diff($eligible)->keys() as $field) {
                    $validator->errors()->add($field, 'Choose an eligible participant in this category.');
                }
            }

            if ($match->hasNoAdvancingParticipant()) {
                $validator->errors()->add('match', 'This bracket matchup has no participant who can advance.');

                return;
            }

            if ($match->status !== SportMatch::STATUS_COMPLETED
                && in_array($status, [SportMatch::STATUS_IN_PROGRESS, SportMatch::STATUS_COMPLETED], true)) {
                $participants = collect(['home_team_id', 'away_team_id'])->map(
                    fn (string $field): ?int => $this->has($field) ? ($this->integer($field) ?: null) : $match->{$field},
                )->filter();

                if ($sportEvent->teams()->whereKey($participants->all())->where('qualification_status', SportTeam::QUALIFICATION_DISQUALIFIED)->exists()) {
                    $validator->errors()->add('match', 'A match with a withdrawn participant is resolved by forfeit.');

                    return;
                }
            }

            if ($correcting) {
                if ($match->status !== SportMatch::STATUS_COMPLETED || $status !== SportMatch::STATUS_COMPLETED
                    || $match->result_type !== SportMatch::RESULT_NORMAL || $resultType !== SportMatch::RESULT_NORMAL || $mode === null) {
                    $validator->errors()->add('match', 'Only the final score of a completed game can be corrected.');

                    return;
                }

                if ($match->phase === SportMatch::PHASE_ROUND_ROBIN && $sportEvent->qualification_finalized_at !== null) {
                    $validator->errors()->add('match', 'League scores are locked after qualification is finalized.');

                    return;
                }

                if ($this->input('result_revision') !== $match->resultRevision()) {
                    $validator->errors()->add('match', 'Another update changed this result. Refresh the match before saving a correction.');

                    return;
                }
            } elseif ($mode !== null && $match->status === SportMatch::STATUS_COMPLETED) {
                $validator->errors()->add('match', 'Use Edit final score to correct a completed game.');

                return;
            }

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
                $lockedFields = [
                    'home_team_id' => $match->home_team_id,
                    'away_team_id' => $match->away_team_id,
                    'round' => $match->round,
                    'venue' => $match->venue,
                    'status' => $match->status,
                    'result_type' => $match->result_type,
                    'awarded_winner_team_id' => $match->awarded_winner_team_id,
                ];
                if (! $correcting) {
                    $lockedFields += ['home_score' => $match->home_score, 'away_score' => $match->away_score];
                }

                foreach ($lockedFields as $field => $currentValue) {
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

                if (! $correcting && $this->has('score_details') && $this->input('score_details') !== $match->score_details) {
                    $validator->errors()->add('score_details', 'Use Edit final score to correct a completed game.');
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
                if ($this->hasAny(['home_score', 'away_score', 'score_details'])) {
                    $validator->errors()->add('status', 'Live scores are broadcast during play and saved only when the game finishes.');
                }
                if ($mode !== null) {
                    $validator->errors()->add('status', 'Finish the game to save this score.');
                }
                if ($resultType === SportMatch::RESULT_FORFEIT) {
                    $validator->errors()->add(
                        'result_type',
                        'A forfeit result must complete the game.',
                    );
                }

                return;
            }

            if ($mode !== null && ($resultType !== SportMatch::RESULT_NORMAL
                || $match->status === SportMatch::STATUS_CANCELLED
                || $match->home_team_id === null || $match->away_team_id === null || $match->home_team_id === $match->away_team_id)) {
                $validator->errors()->add('match', 'A final score requires two participants in a playable game.');

                return;
            }

            if ($resultType === SportMatch::RESULT_FORFEIT) {
                $winnerId = $this->integer('awarded_winner_team_id', $match->awarded_winner_team_id ?? 0);

                if (! in_array($winnerId, [$match->home_team_id, $match->away_team_id], true)) {
                    $validator->errors()->add(
                        'awarded_winner_team_id',
                        'Select one of the match participants as the forfeit winner.',
                    );
                }

                return;
            }

            if ($mode === SportScoringEngine::ENTRY_DIRECT) {
                $this->validateDirectScore($validator, $sportEvent, $match);

                return;
            }

            $homeScore = $this->input('home_score', $match->home_score);
            $awayScore = $this->input('away_score', $match->away_score);
            $scoreDetails = $mode === SportScoringEngine::ENTRY_DETAILED
                ? $this->input('score_details')
                : $this->input('score_details', $match->score_details);

            if ($mode === SportScoringEngine::ENTRY_DETAILED
                || (is_array($scoreDetails) && $scoreDetails !== [] && ($scoreDetails['entry_mode'] ?? null) !== SportScoringEngine::ENTRY_DIRECT)) {
                $scoreDetails = is_array($scoreDetails) ? $scoreDetails : [];
                if (is_array($match->score_details)) {
                    $scoreDetails = array_merge(SportScoringEngine::scoreMetadata($match->score_details), array_filter($scoreDetails, fn ($v) => $v !== null));
                }

                $this->validateScoreDetails($validator, $sportEvent, $scoreDetails);
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $engine = app(SportScoringEngine::class);
                $computed = $engine->computeSummary($sportEvent->sport_type, $scoreDetails, $homeScore, $awayScore);
                if ($mode === SportScoringEngine::ENTRY_DETAILED || $homeScore === null) {
                    $homeScore = $computed['home_score'];
                }
                if ($mode === SportScoringEngine::ENTRY_DETAILED || $awayScore === null) {
                    $awayScore = $computed['away_score'];
                }

                if ($mode === SportScoringEngine::ENTRY_DETAILED
                    && $engine->resolveProfile($sportEvent->sport_type) === SportScoringEngine::PROFILE_SET_BASED
                    && ! $this->hasWinningTotal((int) $homeScore, (int) $awayScore, $engine->getProfileConfig($sportEvent->sport_type)['target_sets'])) {
                    $validator->errors()->add('score_details', 'One side must win the required sets or games before finishing.');

                    return;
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
                    || in_array($sportEvent->bracket_format, ['single_elimination', 'double_elimination'], true)
                    || $match->isPlayoff())
                && $isTie
            ) {
                $validator->errors()->add('away_score', 'This game must have a winner.');
            }
        });
        $validator->validate();
    }

    private function validateDirectScore(Validator $validator, SportEvent $sport, SportMatch $match): void
    {
        $rules = app(SportScoringEngine::class)->directScoreRules($sport, $match);

        if ($rules === null) {
            $validator->errors()->add('score_mode', 'Use the detailed scorer for this sport.');

            return;
        }

        if (! $this->filled(['home_score', 'away_score'])) {
            $validator->errors()->add('home_score', 'Enter both final scores.');

            return;
        }

        $home = $this->integer('home_score');
        $away = $this->integer('away_score');
        $target = $rules['series'] ? $this->integer('series_wins', $rules['target']) : $rules['target'];

        if ($target !== null && ! $this->hasWinningTotal($home, $away, $target)) {
            $validator->errors()->add('home_score', "One side must win exactly {$target} {$rules['unit']} and the other must finish below that target.");
        } elseif (! $rules['allow_draw'] && $home === $away) {
            $validator->errors()->add('away_score', 'This game must have a winner.');
        }
    }

    private function hasWinningTotal(int $home, int $away, int $target): bool
    {
        return max($home, $away) === $target && min($home, $away) < $target;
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
