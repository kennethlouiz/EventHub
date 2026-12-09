<?php

namespace App\Support;

use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\SportScoring\SportScoringEngine;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;
use LogicException;

/**
 * Persist fixture graphs and propagate participants through winner/loser slots.
 * Generation locks the sport row in a transaction. Advancement and correction
 * methods also lock touched matches, but callers of correction/withdrawal methods
 * own the surrounding transaction and authorization boundary.
 */
class SportFixtureGenerator
{
    public function __construct(
        private readonly SportFixtureDraw $draw,
        private readonly SportByeResolver $byeResolver,
    ) {}

    /**
     * Generate the initial competition fixtures.
     * Eligible entrants are randomly drawn unless explicit manual matchups supply
     * seed order. Replacement is rejected after saved results or finalized state;
     * manual replacement additionally requires the current fixture attribute hash.
     * CSPC athletics uses individual results instead, and combat draws require
     * locked weight-class rosters. Created byes advance before returning fresh models.
     *
     * @param  list<array{home_team_id: int|null, away_team_id: int|null, round?: int}>|null  $manualMatchups
     * @return Collection<int, SportMatch>
     */
    public function generate(
        SportEvent $sportEvent,
        bool $replaceExisting = false,
        ?string $division = null,
        ?array $manualMatchups = null,
        ?string $fixtureRevision = null,
    ): Collection {
        return DB::transaction(function () use ($sportEvent, $replaceExisting, $division, $manualMatchups, $fixtureRevision): Collection {
            $sportEvent = SportEvent::query()->lockForUpdate()->findOrFail($sportEvent->id);

            return $this->buildInitialFixtures($sportEvent, $replaceExisting, $division, $manualMatchups, $fixtureRevision);
        });
    }

    /**
     * @param  list<array{home_team_id: int|null, away_team_id: int|null, round?: int}>|null  $manualMatchups
     * @return Collection<int, SportMatch>
     */
    private function buildInitialFixtures(
        SportEvent $sportEvent,
        bool $replaceExisting,
        ?string $division,
        ?array $manualMatchups,
        ?string $fixtureRevision,
    ): Collection {
        $format = $sportEvent->bracket_format ?: 'none';

        if (! in_array($format, ['round_robin', 'single_elimination', 'double_elimination'], true)) {
            throw new InvalidArgumentException('Fixture generation requires round robin, single elimination, or double elimination.');
        }

        $teams = $sportEvent->teams()
            ->eligibleForMatchups()
            ->with('memberships.student')
            ->withCount('memberships')
            ->orderByRaw('seed is null')
            ->orderBy('seed')
            ->orderBy('id')
            ->get();

        if ($teams->count() < 2) {
            throw new InvalidArgumentException('At least 2 eligible participants are required to generate fixtures.');
        }

        $sportEvent->loadMissing('event');
        if (
            $sportEvent->event?->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
            && CspcIntramuralsRules::isAthletics($sportEvent->sport_type)
        ) {
            throw new InvalidArgumentException('Athletics results are recorded per athlete in the Results tab, not as matchups.');
        }

        if (
            $sportEvent->event?->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
            && ! CspcIntramuralsRules::isCombatWeightSport($sportEvent->sport_type)
        ) {
            $limits = CspcIntramuralsRules::getSportParticipantLimits($sportEvent->sport_type);
            $incompleteTeam = $teams->first(
                fn (SportTeam $team): bool => $team->memberships_count < $limits['min_players'],
            );
            if ($incompleteTeam !== null) {
                throw new InvalidArgumentException(
                    "{$incompleteTeam->name} requires at least {$limits['min_players']} players.",
                );
            }
        }

        $isSubpointSport = $sportEvent->event?->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
            && CspcIntramuralsRules::isSubpointSport($sportEvent->sport_type);
        $isCombat = $this->draw->usesWeightClasses($sportEvent);
        $buildMissingOnly = $isCombat && $division === null && ! $replaceExisting;

        $roundRobinMatchups = null;
        $manualSeeds = null;
        if ($manualMatchups !== null) {
            if ($isCombat) {
                if ($division === null || ! in_array($division, CspcIntramuralsRules::divisionsForSport($sportEvent->sport_type), true)) {
                    throw new InvalidArgumentException('Select a weight class for this sport.');
                }
                $this->lockedWeightClasses($sportEvent, [$division], $division);
            } elseif ($division !== null) {
                throw new InvalidArgumentException('This sport does not support a separate draw by division.');
            }

            $participantIds = $this->draw->participants($teams, $division)->pluck('id')->all();
            if (count($participantIds) < 2) {
                throw new InvalidArgumentException('At least 2 eligible participants are required to set matchups.');
            }

            $submittedIds = collect($manualMatchups)
                ->flatMap(fn (array $matchup): array => [$matchup['home_team_id'], $matchup['away_team_id']])
                ->filter()->unique();
            if ($submittedIds->diff($participantIds)->isNotEmpty()) {
                throw new InvalidArgumentException('A selected participant is no longer eligible. Reopen manual matchup setup and review the current draw.');
            }

            if (! $isCombat && $format === 'round_robin') {
                $roundRobinMatchups = $this->draw->validateRoundRobin($participantIds, $manualMatchups);
            } else {
                $manualSeeds = $this->draw->eliminationSeeds($participantIds, $manualMatchups);
            }
        }

        $existing = $this->draw->matchesInDivision($sportEvent->matches()->lockForUpdate()->get(), $division);
        if (! $buildMissingOnly) {
            $this->guardInitialRegeneration($sportEvent, $existing, $replaceExisting, $manualMatchups !== null, $isCombat && $division !== null, $fixtureRevision);
        }

        if ($replaceExisting) {
            $sportEvent->matches()->whereKey($existing->modelKeys())->delete();
        }

        if ($division === null) {
            $sportEvent->update([
                'qualification_finalized_at' => null,
                'champion_team_id' => null,
            ]);
        }

        if ($isSubpointSport) {
            $targetDivisions = $division !== null
                ? [$division]
                : CspcIntramuralsRules::divisionsForSport($sportEvent->sport_type);

            if ($isCombat) {
                $targetDivisions = $this->lockedWeightClasses($sportEvent, $targetDivisions, $division);

                if ($buildMissingOnly) {
                    $built = $existing
                        ->map(fn (SportMatch $m): ?string => $m->score_details['division'] ?? null)
                        ->filter()
                        ->unique()
                        ->all();
                    $targetDivisions = array_values(array_diff($targetDivisions, $built));

                    if ($targetDivisions === []) {
                        throw new InvalidArgumentException('Brackets already exist for every locked weight class. Confirm replacement to regenerate.');
                    }
                }
            }

            $allDivisionMatches = collect();
            foreach ($targetDivisions as $div) {
                if ($isCombat) {
                    $divTeams = $this->draw->participants($teams, $div);

                    if ($divTeams->count() < 2) {
                        if ($division !== null) {
                            throw new InvalidArgumentException("{$div} needs at least 2 named athletes to form a bracket.");
                        }

                        continue;
                    }
                } else {
                    $divTeams = $teams->filter(fn (SportTeam $team): bool => str_ends_with(trim($team->name), "({$div})"));
                    if ($divTeams->count() < 2) {
                        $divTeams = $teams;
                    }
                }
                $teamsToSeed = $manualSeeds === null
                    ? $divTeams->shuffle()->values()
                    : collect($manualSeeds)->map($divTeams->keyBy('id')->get(...));
                $divMatches = $this->createSingleElimination(
                    $sportEvent,
                    $teamsToSeed,
                    SportMatch::PHASE_WINNERS_BRACKET,
                    singleByeLast: true,
                    division: $div,
                );
                $this->advanceCompletedByes($divMatches);
                $allDivisionMatches = $allDivisionMatches->concat($divMatches);
            }

            if ($isCombat && $allDivisionMatches->isEmpty()) {
                throw new InvalidArgumentException('No locked weight class has at least 2 named athletes yet.');
            }

            return $allDivisionMatches->map->fresh();
        }

        $sportEvent->teams()->eligibleForMatchups()->update([
            'seed' => null,
            'qualification_status' => SportTeam::QUALIFICATION_PENDING,
        ]);

        $teamsToSeed = $manualSeeds === null
            ? $teams->shuffle()->values()
            : collect($manualSeeds)->map($teams->keyBy('id')->get(...));

        if (in_array($format, ['single_elimination', 'double_elimination'], true)) {
            $teamsToSeed->each(
                fn (SportTeam $team, int $index) => $team->update(['seed' => $index + 1]),
            );
        }

        $matches = match ($format) {
            'round_robin' => $this->createRoundRobin(
                $sportEvent,
                $roundRobinMatchups ?? $this->draw->roundRobinPairings($teamsToSeed->pluck('id')->all()),
            ),
            'double_elimination' => $this->createDoubleElimination($sportEvent, $teamsToSeed, singleByeLast: true),
            default => $this->createSingleElimination(
                $sportEvent,
                $teamsToSeed,
                SportMatch::PHASE_WINNERS_BRACKET,
                singleByeLast: true,
            ),
        };

        $this->advanceCompletedByes($matches);

        return $matches->map->fresh();
    }

    /**
     * Generate playoffs only from organizer-finalized qualification seeds.
     * Lock the sport and reject incomplete initial results, invalid qualifier seeds,
     * or an existing playoff bracket before creating any playoff graph.
     *
     * @return Collection<int, SportMatch>
     */
    public function generatePlayoffs(SportEvent $sportEvent): Collection
    {
        return DB::transaction(function () use ($sportEvent): Collection {
            $sportEvent = SportEvent::query()->lockForUpdate()->findOrFail($sportEvent->id);
            $qualifiers = $this->playoffQualifiers($sportEvent);
            $sportEvent->update(['champion_team_id' => null]);

            $matches = $sportEvent->playoff_format === 'double_elimination'
                ? $this->createDoubleElimination($sportEvent, $qualifiers, singleByeLast: false)
                : $this->createSingleElimination($sportEvent, $qualifiers, SportMatch::PHASE_WINNERS_BRACKET, singleByeLast: false);

            $this->advanceCompletedByes($matches);

            return $matches->map->fresh();
        });
    }

    /** @return Collection<int, SportTeam> */
    private function playoffQualifiers(SportEvent $sportEvent): Collection
    {
        if (! $sportEvent->hasPlayoffs()) {
            throw new InvalidArgumentException('This competition is not configured with playoffs.');
        }

        if ($sportEvent->qualification_finalized_at === null) {
            throw new InvalidArgumentException('Finalize qualification before generating the playoff bracket.');
        }

        $initialMatches = $sportEvent->matches()
            ->where('phase', SportMatch::PHASE_ROUND_ROBIN)
            ->where('status', '!=', SportMatch::STATUS_CANCELLED)
            ->get();

        if (
            $initialMatches->isEmpty()
            || $initialMatches->contains(fn (SportMatch $match) => $match->status !== SportMatch::STATUS_COMPLETED)
        ) {
            throw new InvalidArgumentException('Every initial-stage match must be completed before playoffs.');
        }

        if ($sportEvent->matches()->whereIn('phase', $this->playoffPhases())->exists()) {
            throw new InvalidArgumentException('The playoff bracket has already been generated.');
        }

        $qualifierCount = (int) $sportEvent->playoff_qualifiers;
        $qualifiers = $sportEvent->teams()
            ->where('qualification_status', SportTeam::QUALIFICATION_QUALIFIED)
            ->orderBy('seed')
            ->get();

        if (
            $qualifierCount < 2
            || $qualifiers->count() !== $qualifierCount
            || $qualifiers->pluck('seed')->filter()->unique()->count() !== $qualifierCount
        ) {
            throw new InvalidArgumentException('Finalized qualification seeds are incomplete or invalid. Reset qualification and confirm the eligible teams.');
        }

        return $qualifiers;
    }

    /** Resolve pending appearances after withdrawal; the caller supplies the transaction. */
    public function advanceWithdrawal(SportEvent $sport, SportTeam $team): void
    {
        $pendingMatches = $sport->matches()
            ->where(fn ($query) => $query->where('home_team_id', $team->id)->orWhere('away_team_id', $team->id))
            ->whereIn('status', [SportMatch::STATUS_SCHEDULED, SportMatch::STATUS_IN_PROGRESS])
            ->lockForUpdate()
            ->get();

        foreach ($pendingMatches as $match) {
            $this->resolvePendingMatch($match);
        }

        if ($sport->bracket_format === 'round_robin' && $sport->champion_team_id === null) {
            $this->resolveRoundRobinChampion($sport);
        }
    }

    /**
     * Propagate a completed result or a no-advancing-participant outcome.
     * Lock the source and destination rows in a transaction, reject occupied slots,
     * and recursively resolve newly known byes/withdrawals. Terminal bracket results
     * set the champion; round-robin champions require all counted matches complete.
     */
    public function advanceWinner(SportMatch $match): void
    {
        $match->refresh();

        if ($match->status !== SportMatch::STATUS_COMPLETED && ! $match->hasNoAdvancingParticipant()) {
            return;
        }

        if ($match->phase === SportMatch::PHASE_ROUND_ROBIN) {
            $this->resolveRoundRobinChampion($match->sportEvent()->firstOrFail());
        }

        $winnerId = $match->winnerTeamId();

        if ($winnerId === null && ! $match->hasNoAdvancingParticipant()) {
            return;
        }

        DB::transaction(function () use ($match, $winnerId): void {
            /** @var SportMatch $lockedMatch */
            $lockedMatch = SportMatch::query()->lockForUpdate()->findOrFail($match->id);
            $lockedMatch->loadMissing('sportEvent');
            $loserId = $lockedMatch->loserSlotVacated() ? null : $lockedMatch->loserTeamId();

            if ($winnerId !== null && $lockedMatch->phase === SportMatch::PHASE_GRAND_FINAL) {
                $this->completeGrandFinal($lockedMatch, $winnerId);

                return;
            }

            if ($winnerId !== null && $lockedMatch->phase === SportMatch::PHASE_GRAND_FINAL_RESET) {
                $lockedMatch->sportEvent->update(['champion_team_id' => $winnerId]);

                return;
            }

            $winnerTarget = $this->placeParticipant(
                $lockedMatch->winner_to_match_id,
                $lockedMatch->winner_to_slot,
                $winnerId,
            );
            $loserTarget = $this->placeParticipant(
                $lockedMatch->loser_to_match_id,
                $lockedMatch->loser_to_slot,
                $loserId,
            );

            if (
                $winnerId !== null
                && $lockedMatch->isPlayoff()
                && $winnerTarget === null
                && $loserTarget === null
                && $lockedMatch->phase === SportMatch::PHASE_WINNERS_BRACKET
            ) {
                $lockedMatch->sportEvent->update(['champion_team_id' => $winnerId]);

                return;
            }

            foreach (collect([$winnerTarget, $loserTarget])->filter()->unique('id') as $target) {
                $this->resolvePendingMatch($target);
            }
        });
    }

    /**
     * Reconcile a changed result with unplayed downstream slots and propagated byes.
     * Verify prior participants, eligibility, unstarted targets, and distinct sides
     * before applying updates. Saved results/score breakdowns or an existing active
     * Grand Final reset block incompatible changes. The caller owns rollback scope;
     * this method does not begin its own surrounding correction transaction.
     *
     * @throws ValidationException A downstream participant or result cannot safely be replaced.
     */
    public function correctAdvancement(SportEvent $sport, SportMatch $match, ?int $previousWinner, ?int $previousLoser): void
    {
        if ($match->phase === SportMatch::PHASE_ROUND_ROBIN) {
            $this->resolveRoundRobinChampion($sport);

            return;
        }

        $winner = $match->winnerTeamId();
        $loser = $match->loserTeamId();

        if ($winner === $previousWinner && $loser === $previousLoser) {
            return;
        }

        if ($match->phase === SportMatch::PHASE_GRAND_FINAL && $sport->matches()
            ->where('phase', SportMatch::PHASE_GRAND_FINAL_RESET)
            ->where('status', '!=', SportMatch::STATUS_CANCELLED)
            ->exists()) {
            throw ValidationException::withMessages(['match' => 'The winner cannot change while a Grand Final reset exists.']);
        }

        $routes = [
            [$match->winner_to_match_id, $match->winner_to_slot, $previousWinner, $winner],
            [$match->loser_to_match_id, $match->loser_to_slot, $previousLoser, $loser],
        ];
        $changes = [];
        $targets = collect();

        while ($routes !== []) {
            [$targetId, $slot, $previousTeam, $nextTeam] = array_shift($routes);

            if ($targetId === null || $previousTeam === $nextTeam) {
                continue;
            }

            $target = $targets->get($targetId) ?? $sport->matches()->lockForUpdate()->find($targetId);
            $label = $target?->bracket_key ?? "Match #{$targetId}";

            if ($target === null || $targetId === $match->id || ! in_array($slot, ['home', 'away'], true)
                || $previousTeam === null || $nextTeam === null) {
                throw ValidationException::withMessages(['match' => "The advancement into {$label} could not be verified."]);
            }

            if ($sport->teams()->eligibleForMatchups()->whereKey($nextTeam)->doesntExist()) {
                throw ValidationException::withMessages(['match' => "The correction would advance a withdrawn participant into {$label}."]);
            }

            $column = "{$slot}_team_id";
            if (isset($changes[$targetId][$column]) || $target->{$column} !== $previousTeam) {
                throw ValidationException::withMessages(['match' => "{$label} has an unexpected participant."]);
            }

            $isBye = $target->status === SportMatch::STATUS_COMPLETED
                && $target->result_type === SportMatch::RESULT_BYE
                && $target->awarded_winner_team_id === $previousTeam
                && ($target->home_team_id === null || $target->away_team_id === null);

            if ((! $isBye && ($target->status !== SportMatch::STATUS_SCHEDULED
                || $target->result_type !== SportMatch::RESULT_NORMAL || $target->awarded_winner_team_id !== null))
                || $target->home_score !== null || $target->away_score !== null
                || SportScoringEngine::hasScoreBreakdown($target->score_details)) {
                throw ValidationException::withMessages(['match' => "The winner cannot change because {$label} has started or has a saved result."]);
            }

            $targets->put($targetId, $target);
            $changes[$targetId][$column] = $nextTeam;

            if ($isBye) {
                $changes[$targetId]['awarded_winner_team_id'] = $nextTeam;
                $routes[] = [$target->winner_to_match_id, $target->winner_to_slot, $previousTeam, $nextTeam];
            }
        }

        foreach ($changes as $targetId => $attributes) {
            $target = $targets->get($targetId);
            $home = $attributes['home_team_id'] ?? $target->home_team_id;
            $away = $attributes['away_team_id'] ?? $target->away_team_id;

            if ($home !== null && $home === $away) {
                throw ValidationException::withMessages(['match' => 'This correction would place the same participant in both match slots.']);
            }

            $target->update($attributes);

            if ($target->result_type === SportMatch::RESULT_BYE && $target->winner_to_match_id === null && $target->loser_to_match_id === null) {
                $this->advanceWinner($target);
            }
        }

        if ($changes === []) {
            $this->advanceWinner($match);
        }

        foreach ($targets as $target) {
            $this->resolvePendingMatch($target);
        }
    }

    /**
     * Weight classes whose roster is locked, limited to the requested class when one is given.
     *
     * @param  list<string>  $divisions
     * @return list<string>
     */
    private function lockedWeightClasses(SportEvent $sportEvent, array $divisions, ?string $requested): array
    {
        if ($requested !== null && ! $sportEvent->isDisciplineLocked($requested)) {
            throw new InvalidArgumentException("Lock the {$requested} roster before generating its bracket.");
        }

        $locked = array_values(array_filter(
            $divisions,
            fn (string $division): bool => $sportEvent->isDisciplineLocked($division),
        ));

        if ($locked === []) {
            throw new InvalidArgumentException('Lock at least one weight class roster before generating brackets.');
        }

        return $locked;
    }

    /**
     * @param  Collection<int, SportMatch>  $existingMatches
     */
    private function guardInitialRegeneration(
        SportEvent $sportEvent,
        Collection $existingMatches,
        bool $replaceExisting,
        bool $manual,
        bool $weightClass,
        ?string $fixtureRevision,
    ): void {
        if (! $replaceExisting && $existingMatches->isNotEmpty()) {
            throw new InvalidArgumentException('Fixtures already exist. Confirm replacement to regenerate.');
        }

        if (
            ($manual || $existingMatches->isNotEmpty())
            && ! $this->draw->canReplace($sportEvent, $existingMatches, $weightClass)
        ) {
            throw new InvalidArgumentException(
                'Fixtures cannot be regenerated after results, qualification, playoffs, or a champion exist.',
            );
        }

        if ($manual && $replaceExisting && ($existingMatches->isEmpty() || $fixtureRevision !== $this->draw->revision($existingMatches))) {
            throw new InvalidArgumentException('The existing fixtures have changed. Reopen manual matchup setup and review the current draw.');
        }
    }

    /**
     * @param  list<array{home_team_id: int, away_team_id: int, round: int}>  $matchups
     * @return Collection<int, SportMatch>
     */
    private function createRoundRobin(SportEvent $sportEvent, array $matchups): Collection
    {
        $matches = collect();
        $matchNumbers = [];

        foreach ($matchups as $matchup) {
            $round = $matchup['round'];
            $matchNumber = $matchNumbers[$round] = ($matchNumbers[$round] ?? 0) + 1;
            $matches->push($sportEvent->matches()->create([
                ...$matchup,
                'phase' => SportMatch::PHASE_ROUND_ROBIN,
                'bracket_key' => "RR-R{$round}-M{$matchNumber}",
                'status' => SportMatch::STATUS_SCHEDULED,
            ]));
        }

        return $matches;
    }

    /**
     * @param  Collection<int, SportTeam>  $seededTeams
     * @return Collection<int, SportMatch>
     */
    private function createSingleElimination(
        SportEvent $sportEvent,
        Collection $seededTeams,
        string $phase,
        bool $singleByeLast,
        ?string $division = null,
    ): Collection {
        $bracketSize = $this->draw->bracketSize($seededTeams->count());
        $roundCount = (int) log($bracketSize, 2);
        $rounds = [];
        $allMatches = collect();
        $isAthletics = str_contains(strtolower($sportEvent->sport_type), 'athletics');
        $detailKey = $isAthletics ? 'discipline' : 'division';

        for ($round = 1; $round <= $roundCount; $round++) {
            $matchCount = intdiv($bracketSize, 2 ** $round);
            $rounds[$round] = collect();

            for ($index = 0; $index < $matchCount; $index++) {
                $bracketKey = $division !== null
                    ? "{$division}-W-R{$round}-M".($index + 1)
                    : "W-R{$round}-M".($index + 1);

                $details = $division !== null
                    ? array_filter([
                        $detailKey => $division,
                        'mode' => $isAthletics ? (CspcIntramuralsRules::ATHLETICS_DISCIPLINES[$division] ?? 'time') : null,
                    ])
                    : null;

                $match = $sportEvent->matches()->create([
                    'round' => $round,
                    'phase' => $phase,
                    'bracket_key' => $bracketKey,
                    'status' => SportMatch::STATUS_SCHEDULED,
                    'score_details' => $details,
                ]);
                $rounds[$round]->push($match);
                $allMatches->push($match);
            }
        }

        for ($round = 1; $round < $roundCount; $round++) {
            foreach ($rounds[$round] as $index => $match) {
                $target = $rounds[$round + 1][intdiv($index, 2)];
                $match->update([
                    'winner_to_match_id' => $target->id,
                    'winner_to_slot' => $index % 2 === 0 ? 'home' : 'away',
                ]);
            }
        }

        $teamsBySeed = $seededTeams->values();
        $positions = $this->draw->openingSeedPairs($seededTeams->count(), $singleByeLast);

        foreach ($rounds[1] as $index => $match) {
            [$homeSeed, $awaySeed] = $positions[$index];
            $home = $teamsBySeed->get($homeSeed - 1);
            $away = $teamsBySeed->get($awaySeed - 1);
            $attributes = [
                'home_team_id' => $home?->id,
                'away_team_id' => $away?->id,
            ];

            if (($home === null) xor ($away === null)) {
                $winner = $home ?? $away;
                $attributes += [
                    'status' => SportMatch::STATUS_COMPLETED,
                    'result_type' => SportMatch::RESULT_BYE,
                    'awarded_winner_team_id' => $winner->id,
                ];
            }

            $match->update($attributes);
        }

        if ($sportEvent->has_third_place_match && $roundCount >= 2) {
            $thirdPlaceBracketKey = $division !== null
                ? "{$division}-3RD-PLACE"
                : '3RD-PLACE';

            $thirdPlaceDetails = $division !== null
                ? array_filter([
                    $detailKey => $division,
                    'mode' => $isAthletics ? (CspcIntramuralsRules::ATHLETICS_DISCIPLINES[$division] ?? 'time') : null,
                ])
                : null;

            $thirdPlaceMatch = $sportEvent->matches()->create([
                'round' => $roundCount,
                'phase' => SportMatch::PHASE_THIRD_PLACE,
                'bracket_key' => $thirdPlaceBracketKey,
                'status' => SportMatch::STATUS_SCHEDULED,
                'score_details' => $thirdPlaceDetails,
            ]);

            $semiFinals = $rounds[$roundCount - 1] ?? collect();
            if ($semiFinals->count() >= 2) {
                $semiFinals[0]->update([
                    'loser_to_match_id' => $thirdPlaceMatch->id,
                    'loser_to_slot' => 'home',
                ]);
                $semiFinals[1]->update([
                    'loser_to_match_id' => $thirdPlaceMatch->id,
                    'loser_to_slot' => 'away',
                ]);
            }

            $allMatches->push($thirdPlaceMatch);
        }

        return $allMatches;
    }

    /**
     * @param  Collection<int, SportTeam>  $seededTeams
     * @return Collection<int, SportMatch>
     */
    private function createDoubleElimination(
        SportEvent $sportEvent,
        Collection $seededTeams,
        bool $singleByeLast,
    ): Collection {
        $count = $seededTeams->count();
        $bracketSize = $this->draw->bracketSize($count);

        if ($count < 2) {
            throw new InvalidArgumentException('Double-elimination requires at least 2 teams.');
        }

        $winners = $this->createSingleElimination(
            $sportEvent,
            $seededTeams,
            SportMatch::PHASE_WINNERS_BRACKET,
            $singleByeLast,
        );
        $winnerRounds = $winners->groupBy('round')->sortKeys();
        $roundCount = $winnerRounds->count();
        $loserRounds = [];
        $allMatches = $winners->values();

        for ($round = 1; $round <= max(0, 2 * $roundCount - 2); $round++) {
            $exponent = $round % 2 === 1
                ? intdiv($round + 3, 2)
                : intdiv($round + 2, 2);
            $matchCount = intdiv($bracketSize, 2 ** $exponent);
            $matchCount = max(1, $matchCount);
            $loserRounds[$round] = collect();

            for ($index = 0; $index < $matchCount; $index++) {
                $match = $sportEvent->matches()->create([
                    'round' => $round,
                    'phase' => SportMatch::PHASE_LOSERS_BRACKET,
                    'bracket_key' => "L-R{$round}-M".($index + 1),
                    'status' => SportMatch::STATUS_SCHEDULED,
                ]);
                $loserRounds[$round]->push($match);
                $allMatches->push($match);
            }
        }

        if ($roundCount > 1) {
            foreach ($winnerRounds[1] as $index => $match) {
                $target = $loserRounds[1][intdiv($index, 2)];
                $match->update([
                    'loser_to_match_id' => $target->id,
                    'loser_to_slot' => $index % 2 === 0 ? 'home' : 'away',
                ]);
            }

            for ($winnerRound = 2; $winnerRound <= $roundCount; $winnerRound++) {
                $loserRound = 2 * $winnerRound - 2;
                $roundMatches = $winnerRounds[$winnerRound];

                foreach ($roundMatches as $index => $match) {
                    // Swap sibling paths so a drop does not immediately revisit its own branch.
                    $targetIndex = $roundMatches->count() === 1 ? $index : ($index ^ 1);
                    $target = $loserRounds[$loserRound][$targetIndex];
                    $match->update([
                        'loser_to_match_id' => $target->id,
                        'loser_to_slot' => 'away',
                    ]);
                }
            }

            $lastLoserRound = count($loserRounds);

            for ($loserRound = 1; $loserRound < $lastLoserRound; $loserRound++) {
                foreach ($loserRounds[$loserRound] as $index => $match) {
                    $targetIndex = $loserRound % 2 === 1 ? $index : intdiv($index, 2);
                    $target = $loserRounds[$loserRound + 1][$targetIndex];
                    $match->update([
                        'winner_to_match_id' => $target->id,
                        'winner_to_slot' => $loserRound % 2 === 1
                            ? 'home'
                            : ($index % 2 === 0 ? 'home' : 'away'),
                    ]);
                }
            }
        }

        $finalRound = count($loserRounds) > 0 ? count($loserRounds) + 1 : $roundCount + 1;

        $grandFinal = $sportEvent->matches()->create([
            'round' => $finalRound,
            'phase' => SportMatch::PHASE_GRAND_FINAL,
            'bracket_key' => 'GF-1',
            'status' => SportMatch::STATUS_SCHEDULED,
        ]);
        $allMatches->push($grandFinal);

        $winnersFinal = $winnerRounds->last()->first();
        $winnersFinal->update([
            'winner_to_match_id' => $grandFinal->id,
            'winner_to_slot' => 'home',
        ]);

        if ($roundCount === 1) {
            $winnersFinal->update([
                'loser_to_match_id' => $grandFinal->id,
                'loser_to_slot' => 'away',
            ]);
        } else {
            $loserRounds[count($loserRounds)]->first()->update([
                'winner_to_match_id' => $grandFinal->id,
                'winner_to_slot' => 'away',
            ]);
        }

        return $allMatches;
    }

    /** Record the Grand Final winner directly; this implementation does not create a reset here. */
    private function completeGrandFinal(SportMatch $grandFinal, int $winnerId): void
    {
        $grandFinal->sportEvent->update(['champion_team_id' => $winnerId]);
    }

    private function resolveRoundRobinChampion(SportEvent $sportEvent): void
    {
        if ($sportEvent->hasPlayoffs()) {
            return;
        }

        $matches = $sportEvent->matches()
            ->where('phase', SportMatch::PHASE_ROUND_ROBIN)
            ->where('status', '!=', SportMatch::STATUS_CANCELLED)
            ->get();

        if (
            $matches->isEmpty()
            || $matches->contains(fn (SportMatch $match): bool => $match->status !== SportMatch::STATUS_COMPLETED)
        ) {
            return;
        }

        $standings = app(SportStandingsCalculator::class)->calculate(
            $sportEvent->teams()->orderBy('id')->get(),
            $matches,
            (int) $sportEvent->win_points,
            (int) $sportEvent->draw_points,
            (int) $sportEvent->loss_points,
            $sportEvent->tie_breakers,
        );
        $eligible = collect($standings)->where('qualification_status', '!=', SportTeam::QUALIFICATION_DISQUALIFIED);
        $leader = $eligible->first();
        $tied = $leader !== null && $leader['tie_group'] !== null && $eligible->where('tie_group', $leader['tie_group'])->count() > 1;

        $sportEvent->update(['champion_team_id' => $tied ? null : ($leader['team_id'] ?? null)]);
    }

    private function placeParticipant(?int $matchId, ?string $slot, ?int $teamId): ?SportMatch
    {
        if ($matchId === null || ! in_array($slot, ['home', 'away'], true)) {
            return null;
        }

        /** @var SportMatch $target */
        $target = SportMatch::query()->lockForUpdate()->findOrFail($matchId);
        if ($teamId === null) {
            return $target;
        }

        $column = "{$slot}_team_id";
        $currentTeamId = $target->{$column};

        if ($currentTeamId !== null && $currentTeamId !== $teamId) {
            throw new LogicException('The generated bracket attempted to overwrite an occupied participant slot.');
        }

        $target->update([$column => $teamId]);

        return $target->fresh();
    }

    /**
     * Award an automatic bye/withdrawal outcome only when all empty slots are proven vacant.
     * Keep unresolved bracket feeds pending. An active survivor wins; no survivors
     * cancel the match. Clear score breakdowns while retaining division metadata,
     * then propagate the resulting participant or vacancy through the graph.
     */
    public function resolvePendingMatch(SportMatch $match): void
    {
        $match->refresh();

        if (! in_array($match->status, [SportMatch::STATUS_SCHEDULED, SportMatch::STATUS_IN_PROGRESS], true)) {
            return;
        }

        $participants = SportTeam::query()->whereKey(array_filter([$match->home_team_id, $match->away_team_id]))->get();
        $active = $participants->reject(fn (SportTeam $team): bool => $team->isWithdrawn());
        $hasWithdrawal = $participants->count() !== $active->count();
        $emptySlots = 2 - $participants->count();

        if ($emptySlots === 0 && ! $hasWithdrawal) {
            return;
        }

        if ($emptySlots > 0) {
            if (! $match->isPlayoff() || $match->status !== SportMatch::STATUS_SCHEDULED) {
                return;
            }

            $bracket = $match->sportEvent->matches()->with(['homeTeam', 'awayTeam'])->get();
            $byeSlots = $this->byeResolver->byeSlots($bracket)[$match->id] ?? [];

            if (count(array_filter($byeSlots)) !== $emptySlots) {
                return;
            }
        }

        $winner = $active->first();
        $match->update([
            'status' => $winner === null ? SportMatch::STATUS_CANCELLED : SportMatch::STATUS_COMPLETED,
            'result_type' => $hasWithdrawal ? SportMatch::RESULT_FORFEIT : SportMatch::RESULT_BYE,
            'awarded_winner_team_id' => $winner?->id,
            'home_score' => null,
            'away_score' => null,
            'score_details' => SportScoringEngine::scoreMetadata($match->score_details) ?: null,
        ]);
        $this->advanceWinner($match);
    }

    /**
     * @param  Collection<int, SportMatch>  $matches
     */
    private function advanceCompletedByes(Collection $matches): void
    {
        $matches
            ->where('result_type', SportMatch::RESULT_BYE)
            ->sortBy('round')
            ->each(fn (SportMatch $match) => $this->advanceWinner($match));
    }

    /**
     * @return list<string>
     */
    private function playoffPhases(): array
    {
        return [
            SportMatch::PHASE_WINNERS_BRACKET,
            SportMatch::PHASE_LOSERS_BRACKET,
            SportMatch::PHASE_GRAND_FINAL,
            SportMatch::PHASE_GRAND_FINAL_RESET,
        ];
    }
}
