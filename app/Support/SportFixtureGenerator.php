<?php

namespace App\Support;

use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use LogicException;

class SportFixtureGenerator
{
    /**
     * Generate the initial competition fixtures.
     *
     * @return Collection<int, SportMatch>
     */
    public function generate(SportEvent $sportEvent, bool $replaceExisting = false, ?string $division = null): Collection
    {
        $format = $sportEvent->bracket_format ?: 'none';

        if (! in_array($format, ['round_robin', 'single_elimination', 'double_elimination'], true)) {
            throw new InvalidArgumentException('Fixture generation requires round robin, single elimination, or double elimination.');
        }

        $teams = $sportEvent->teams()
            ->with('memberships.student')
            ->withCount('memberships')
            ->orderByRaw('seed is null')
            ->orderBy('seed')
            ->orderBy('id')
            ->get();

        if ($teams->count() < 2) {
            throw new InvalidArgumentException('At least 2 participants are required to generate fixtures.');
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

        return DB::transaction(function () use ($sportEvent, $format, $teams, $replaceExisting, $division): Collection {
            $isSubpointSport = $sportEvent->event?->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
                && CspcIntramuralsRules::isSubpointSport($sportEvent->sport_type);
            $isCombat = $isSubpointSport && CspcIntramuralsRules::isCombatWeightSport($sportEvent->sport_type);
            $buildMissingOnly = $isCombat && $division === null && ! $replaceExisting;

            if (! $buildMissingOnly) {
                $this->guardInitialRegeneration($sportEvent, $replaceExisting, $division);
            }
            $isAthletics = str_contains(strtolower($sportEvent->sport_type), 'athletics');
            $detailKey = $isAthletics ? 'discipline' : 'division';

            if ($replaceExisting) {
                if ($division !== null) {
                    $sportEvent->matches()
                        ->get()
                        ->filter(fn (SportMatch $m): bool => ($m->score_details[$detailKey] ?? null) === $division || str_starts_with((string) $m->bracket_key, "{$division}-"))
                        ->each->delete();
                } else {
                    $sportEvent->matches()->delete();
                }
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
                        $built = $sportEvent->matches()->get()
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
                    $divTeams = $teams->filter(fn (SportTeam $t): bool => str_ends_with(trim($t->name), "({$div})"));

                    if ($isCombat) {
                        $divTeams = $divTeams->filter(fn (SportTeam $t): bool => $this->isActiveNamedEntry($t));

                        if ($divTeams->count() < 2) {
                            if ($division !== null) {
                                throw new InvalidArgumentException("{$div} needs at least 2 named athletes to form a bracket.");
                            }

                            continue;
                        }
                    } elseif ($divTeams->count() < 2) {
                        $divTeams = $teams;
                    }
                    $teamsToSeed = $divTeams->shuffle()->values();
                    $divMatches = $this->createSingleElimination(
                        $sportEvent,
                        $teamsToSeed,
                        SportMatch::PHASE_WINNERS_BRACKET,
                        $div,
                    );
                    $this->advanceCompletedByes($divMatches);
                    $allDivisionMatches = $allDivisionMatches->concat($divMatches);
                }

                if ($isCombat && $allDivisionMatches->isEmpty()) {
                    throw new InvalidArgumentException('No locked weight class has at least 2 named athletes yet.');
                }

                return $allDivisionMatches->map->fresh();
            }

            $sportEvent->teams()->update([
                'seed' => null,
                'qualification_status' => SportTeam::QUALIFICATION_PENDING,
            ]);

            $teamsToSeed = $teams->shuffle()->values();

            if (in_array($format, ['single_elimination', 'double_elimination'], true)) {
                $teamsToSeed->each(
                    fn (SportTeam $team, int $index) => $team->update(['seed' => $index + 1]),
                );
                $teams = $sportEvent->teams()->orderBy('seed')->get();
            } else {
                $teams = $teamsToSeed;
            }

            $matches = match ($format) {
                'round_robin' => $this->createRoundRobin($sportEvent, $teams),
                'double_elimination' => $this->createDoubleElimination($sportEvent, $teams->values()),
                default => $this->createSingleElimination(
                    $sportEvent,
                    $teams->values(),
                    SportMatch::PHASE_WINNERS_BRACKET,
                ),
            };

            $this->advanceCompletedByes($matches);

            return $matches->map->fresh();
        });
    }

    /**
     * Generate playoffs only from organizer-finalized qualification seeds.
     *
     * @return Collection<int, SportMatch>
     */
    public function generatePlayoffs(SportEvent $sportEvent): Collection
    {
        if (! $sportEvent->hasPlayoffs()) {
            throw new InvalidArgumentException('This competition is not configured with playoffs.');
        }

        if ($sportEvent->qualification_finalized_at === null) {
            throw new InvalidArgumentException('Finalize qualification before generating the playoff bracket.');
        }

        $initialMatches = $sportEvent->matches()
            ->where('phase', SportMatch::PHASE_ROUND_ROBIN)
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
            throw new InvalidArgumentException('Finalized qualification seeds are incomplete or invalid.');
        }

        return DB::transaction(function () use ($sportEvent, $qualifiers): Collection {
            $sportEvent->update(['champion_team_id' => null]);

            $matches = $sportEvent->playoff_format === 'double_elimination'
                ? $this->createDoubleElimination($sportEvent, $qualifiers->values())
                : $this->createSingleElimination(
                    $sportEvent,
                    $qualifiers->values(),
                    SportMatch::PHASE_WINNERS_BRACKET,
                );

            $this->advanceCompletedByes($matches);

            return $matches->map->fresh();
        });
    }

    public function advanceWinner(SportMatch $match): void
    {
        $match->refresh();

        if ($match->status !== SportMatch::STATUS_COMPLETED) {
            return;
        }

        if ($match->phase === SportMatch::PHASE_ROUND_ROBIN) {
            $this->resolveRoundRobinChampion($match->sportEvent()->firstOrFail());
        }

        $winnerId = $match->winnerTeamId();

        if ($winnerId === null) {
            return;
        }

        DB::transaction(function () use ($match, $winnerId): void {
            /** @var SportMatch $lockedMatch */
            $lockedMatch = SportMatch::query()->lockForUpdate()->findOrFail($match->id);
            $lockedMatch->loadMissing('sportEvent');
            $loserId = $lockedMatch->loserTeamId();

            if ($lockedMatch->phase === SportMatch::PHASE_GRAND_FINAL) {
                $this->completeGrandFinal($lockedMatch, $winnerId);

                return;
            }

            if ($lockedMatch->phase === SportMatch::PHASE_GRAND_FINAL_RESET) {
                $lockedMatch->sportEvent->update(['champion_team_id' => $winnerId]);

                return;
            }

            $winnerTarget = $this->placeParticipant(
                $lockedMatch->winner_to_match_id,
                $lockedMatch->winner_to_slot,
                $winnerId,
            );
            $loserTarget = $loserId === null
                ? null
                : $this->placeParticipant(
                    $lockedMatch->loser_to_match_id,
                    $lockedMatch->loser_to_slot,
                    $loserId,
                );

            if (
                $lockedMatch->isPlayoff()
                && $winnerTarget === null
                && $loserTarget === null
                && $lockedMatch->phase === SportMatch::PHASE_WINNERS_BRACKET
            ) {
                $lockedMatch->sportEvent->update(['champion_team_id' => $winnerId]);

                return;
            }

            foreach (collect([$winnerTarget, $loserTarget])->filter()->unique('id') as $target) {
                $this->completeReadyBye($target);
            }
        });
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
     * A bracket seed is a non-withdrawn entry with at least one named athlete (TBD placeholders do not count).
     */
    private function isActiveNamedEntry(SportTeam $team): bool
    {
        if ($team->qualification_status === SportTeam::QUALIFICATION_DISQUALIFIED) {
            return false;
        }

        return $team->memberships->contains(function ($member): bool {
            $name = trim((string) ($member->name ?: $member->student?->name));

            return $name !== '' && strtoupper($name) !== 'TBD';
        });
    }

    private function guardInitialRegeneration(SportEvent $sportEvent, bool $replaceExisting, ?string $division = null): void
    {
        $existingMatches = $sportEvent->matches()->get();

        if ($division !== null) {
            $isAthletics = str_contains(strtolower($sportEvent->sport_type), 'athletics');
            $detailKey = $isAthletics ? 'discipline' : 'division';
            $existingMatches = $existingMatches->filter(
                fn (SportMatch $m): bool => ($m->score_details[$detailKey] ?? null) === $division
                    || str_starts_with((string) $m->bracket_key, "{$division}-")
            );
        }

        if ($existingMatches->isEmpty()) {
            return;
        }

        if (! $replaceExisting) {
            throw new InvalidArgumentException('Fixtures already exist. Confirm replacement to regenerate.');
        }

        $hasResultsOrProgress = $existingMatches->contains(function (SportMatch $match) use ($sportEvent): bool {
            $isGeneratedBye = $match->status === SportMatch::STATUS_COMPLETED
                && $match->result_type === SportMatch::RESULT_BYE
                && $match->home_score === null
                && $match->away_score === null;

            if ($isGeneratedBye) {
                return false;
            }

            return $match->status !== SportMatch::STATUS_SCHEDULED
                || $match->home_score !== null
                || $match->away_score !== null
                || $match->result_type !== SportMatch::RESULT_NORMAL
                || $match->isPlayoff() && $sportEvent->bracket_format === 'round_robin';
        });

        if (
            $hasResultsOrProgress
            || $sportEvent->qualification_finalized_at !== null
            || $sportEvent->champion_team_id !== null
        ) {
            throw new InvalidArgumentException(
                'Fixtures cannot be regenerated after results, qualification, playoffs, or a champion exist.',
            );
        }
    }

    /**
     * @param  Collection<int, SportTeam>  $teams
     * @return Collection<int, SportMatch>
     */
    private function createRoundRobin(SportEvent $sportEvent, Collection $teams): Collection
    {
        $rotation = $teams->values()->map(fn (SportTeam $team): int => $team->id)->all();

        if (count($rotation) % 2 === 1) {
            $rotation[] = null;
        }

        $participantCount = count($rotation);
        $matches = collect();
        $homeCounts = array_fill_keys(array_filter($rotation), 0);
        $awayCounts = array_fill_keys(array_filter($rotation), 0);

        for ($round = 1; $round < $participantCount; $round++) {
            for ($index = 0; $index < intdiv($participantCount, 2); $index++) {
                $left = $rotation[$index];
                $right = $rotation[$participantCount - 1 - $index];

                if ($left === null || $right === null) {
                    continue;
                }

                $leftBalance = $homeCounts[$left] - $awayCounts[$left];
                $rightBalance = $homeCounts[$right] - $awayCounts[$right];
                $leftIsHome = $leftBalance < $rightBalance
                    || ($leftBalance === $rightBalance && (($round + $index) % 2) === 1);
                $homeId = $leftIsHome ? $left : $right;
                $awayId = $leftIsHome ? $right : $left;
                $matches->push($sportEvent->matches()->create([
                    'home_team_id' => $homeId,
                    'away_team_id' => $awayId,
                    'round' => $round,
                    'phase' => SportMatch::PHASE_ROUND_ROBIN,
                    'bracket_key' => "RR-R{$round}-M".($index + 1),
                    'status' => SportMatch::STATUS_SCHEDULED,
                ]));
                $homeCounts[$homeId]++;
                $awayCounts[$awayId]++;
            }

            $fixed = array_shift($rotation);
            $last = array_pop($rotation);
            array_unshift($rotation, $last);
            array_unshift($rotation, $fixed);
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
        ?string $division = null,
    ): Collection {
        $bracketSize = $this->nextPowerOfTwo($seededTeams->count());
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
        $positions = $this->seedPositions($bracketSize);

        foreach ($rounds[1] as $index => $match) {
            $homeSeed = $positions[$index * 2];
            $awaySeed = $positions[$index * 2 + 1];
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
    private function createDoubleElimination(SportEvent $sportEvent, Collection $seededTeams): Collection
    {
        $count = $seededTeams->count();
        $bracketSize = $this->nextPowerOfTwo($count);

        if ($count < 2) {
            throw new InvalidArgumentException('Double-elimination requires at least 2 teams.');
        }

        $winners = $this->createSingleElimination(
            $sportEvent,
            $seededTeams,
            SportMatch::PHASE_WINNERS_BRACKET,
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

                foreach ($winnerRounds[$winnerRound] as $index => $match) {
                    $target = $loserRounds[$loserRound][$index];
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
        $leader = $standings[0] ?? null;

        if ($leader && ! $leader['is_tied']) {
            $sportEvent->update(['champion_team_id' => $leader['team_id']]);
        }
    }

    private function placeParticipant(?int $matchId, ?string $slot, int $teamId): ?SportMatch
    {
        if ($matchId === null || ! in_array($slot, ['home', 'away'], true)) {
            return null;
        }

        /** @var SportMatch $target */
        $target = SportMatch::query()->lockForUpdate()->findOrFail($matchId);
        $column = "{$slot}_team_id";
        $currentTeamId = $target->{$column};

        if ($currentTeamId !== null && $currentTeamId !== $teamId) {
            throw new LogicException('The generated bracket attempted to overwrite an occupied participant slot.');
        }

        $target->update([$column => $teamId]);

        return $target->fresh();
    }

    private function completeReadyBye(SportMatch $match): void
    {
        $match->refresh();

        if (
            $match->status !== SportMatch::STATUS_SCHEDULED
            || ($match->home_team_id === null) === ($match->away_team_id === null)
        ) {
            return;
        }

        $emptySlot = $match->home_team_id === null ? 'home' : 'away';
        $emptySlotHasInboundParticipant = SportMatch::query()
            ->where(function ($query) use ($match, $emptySlot): void {
                $query->where(function ($query) use ($match, $emptySlot): void {
                    $query->where('winner_to_match_id', $match->id)
                        ->where('winner_to_slot', $emptySlot);
                })->orWhere(function ($query) use ($match, $emptySlot): void {
                    $query->where('loser_to_match_id', $match->id)
                        ->where('loser_to_slot', $emptySlot)
                        ->where('result_type', '!=', SportMatch::RESULT_BYE);
                });
            })
            ->exists();

        if ($emptySlotHasInboundParticipant) {
            return;
        }

        $inbound = SportMatch::query()
            ->where('winner_to_match_id', $match->id)
            ->orWhere('loser_to_match_id', $match->id)
            ->get();

        if ($inbound->isNotEmpty() && $inbound->contains(
            fn (SportMatch $source): bool => $source->status !== SportMatch::STATUS_COMPLETED,
        )) {
            return;
        }

        $winnerId = $match->home_team_id ?? $match->away_team_id;
        $match->update([
            'status' => SportMatch::STATUS_COMPLETED,
            'result_type' => SportMatch::RESULT_BYE,
            'awarded_winner_team_id' => $winnerId,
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
     * @return list<int>
     */
    private function seedPositions(int $bracketSize): array
    {
        $positions = [1, 2];

        while (count($positions) < $bracketSize) {
            $mirror = count($positions) * 2 + 1;
            $next = [];

            foreach ($positions as $seed) {
                $next[] = $seed;
                $next[] = $mirror - $seed;
            }

            $positions = $next;
        }

        return $positions;
    }

    private function nextPowerOfTwo(int $count): int
    {
        $size = 1;

        while ($size < $count) {
            $size *= 2;
        }

        return $size;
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
