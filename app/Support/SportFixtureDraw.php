<?php

namespace App\Support;

use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use Illuminate\Support\Collection;
use InvalidArgumentException;

/**
 * Build and validate draw data without persisting fixtures.
 * Manual replacements carry a hash of existing match attributes so generators can
 * reject stale setup screens. Weight-class draws require named, eligible athletes.
 */
class SportFixtureDraw
{
    /**
     * Offer manual setup only while fixtures remain replaceable, preserving valid
     * existing pairings and required bye positions where possible.
     *
     * @param  Collection<int, SportTeam>  $teams
     * @param  Collection<int, SportMatch>  $matches
     * @return list<array<string, mixed>>
     */
    public function manualSetups(SportEvent $sport, Collection $teams, Collection $matches): array
    {
        if (
            ! in_array($sport->bracket_format, ['round_robin', 'single_elimination', 'double_elimination'], true)
            || ($sport->event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025 && CspcIntramuralsRules::isAthletics($sport->sport_type))
        ) {
            return [];
        }

        $divisions = $this->usesWeightClasses($sport)
            ? array_filter(CspcIntramuralsRules::divisionsForSport($sport->sport_type), $sport->isDisciplineLocked(...))
            : [null];
        $setups = [];

        foreach ($divisions as $division) {
            $participants = $this->participants($teams, $division);
            $existing = $this->matchesInDivision($matches, $division);
            if ($participants->count() < 2 || ! $this->canReplace($sport, $existing, $division !== null)) {
                continue;
            }

            $participantIds = $participants->pluck('id')->all();
            $roundRobin = $division === null && $sport->bracket_format === 'round_robin';

            $setups[] = [
                'division' => $division,
                'format' => $roundRobin ? 'round_robin' : 'elimination',
                'participant_ids' => $participantIds,
                'fixture_revision' => $existing->isEmpty() ? null : $this->revision($existing),
                'round_count' => $roundRobin ? $this->roundRobinRoundCount(count($participantIds)) : 1,
                'matchups' => $roundRobin
                    ? $this->roundRobinDraft($participantIds, $existing)
                    : $this->eliminationDraft($participantIds, $existing, $division),
            ];
        }

        return $setups;
    }

    public function usesWeightClasses(SportEvent $sport): bool
    {
        return $sport->event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
            && CspcIntramuralsRules::isCombatWeightSport($sport->sport_type);
    }

    /**
     * @param  Collection<int, SportTeam>  $teams
     * @return Collection<int, SportTeam>
     */
    public function participants(Collection $teams, ?string $division): Collection
    {
        $teams = $teams->reject(fn (SportTeam $team): bool => $team->isWithdrawn());

        if ($division === null) {
            return $teams->values();
        }

        return $teams->filter(function (SportTeam $team) use ($division): bool {
            return SportEvent::disciplineOfTeamName($team->name) === $division
                && $team->memberships->contains(function ($member): bool {
                    $name = trim((string) ($member->name ?: $member->student?->name));

                    return $name !== '' && strtoupper($name) !== 'TBD';
                });
        })->values();
    }

    /**
     * @param  Collection<int, SportMatch>  $matches
     * @return Collection<int, SportMatch>
     */
    public function matchesInDivision(Collection $matches, ?string $division): Collection
    {
        if ($division === null) {
            return $matches;
        }

        return $matches->filter(fn (SportMatch $match): bool => ($match->score_details['division'] ?? $match->score_details['discipline'] ?? null) === $division
            || str_starts_with((string) $match->bracket_key, "{$division}-"));
    }

    /**
     * Completed automatic byes may be replaced; saved scores, normal completed
     * results, finalized qualification, or an applicable champion prevent replacement.
     *
     * @param  Collection<int, SportMatch>  $matches
     */
    public function canReplace(SportEvent $sport, Collection $matches, bool $weightClass = false): bool
    {
        return $sport->qualification_finalized_at === null
            && ($weightClass || $sport->champion_team_id === null)
            && $matches->every(function (SportMatch $match) use ($sport): bool {
                if ($match->home_score !== null || $match->away_score !== null) {
                    return false;
                }

                if ($match->status === SportMatch::STATUS_COMPLETED && $match->result_type === SportMatch::RESULT_BYE) {
                    return true;
                }

                return $match->status === SportMatch::STATUS_SCHEDULED
                    && $match->result_type === SportMatch::RESULT_NORMAL
                    && ! ($match->isPlayoff() && $sport->bracket_format === 'round_robin');
            });
    }

    /**
     * @param  Collection<int, SportMatch>  $matches
     */
    public function revision(Collection $matches): string
    {
        return hash('sha256', serialize($matches->sortBy('id')->map->getAttributes()->values()->all()));
    }

    /**
     * @param  list<int>  $participantIds
     * @param  list<array{home_team_id: int|null, away_team_id: int|null, round?: int}>  $matchups
     * @return list<int>
     */
    public function eliminationSeeds(array $participantIds, array $matchups): array
    {
        $count = count($participantIds);
        $positions = $this->openingSeedPairs($count);
        if (count($matchups) !== count($positions)) {
            throw new InvalidArgumentException('Fill every opening matchup before saving.');
        }

        $seeds = [];
        foreach ($positions as $index => [$homeSeed, $awaySeed]) {
            foreach (['home_team_id' => $homeSeed, 'away_team_id' => $awaySeed] as $side => $seed) {
                $teamId = $matchups[$index][$side];
                if ($seed > $count && $teamId === null) {
                    continue;
                }
                if ($seed > $count || $teamId === null) {
                    throw new InvalidArgumentException('Fill every participant slot and keep each required bye in its marked slot.');
                }

                $seeds[$seed] = (int) $teamId;
            }
        }
        if (count(array_unique($seeds)) !== $count || array_diff($seeds, $participantIds) !== []) {
            throw new InvalidArgumentException('Use each eligible participant exactly once in the opening matchups.');
        }

        ksort($seeds);

        return array_values($seeds);
    }

    /**
     * @param  list<int>  $participantIds
     * @param  list<array{home_team_id: int|null, away_team_id: int|null, round?: int}>  $matchups
     * @return list<array{home_team_id: int, away_team_id: int, round: int}>
     */
    public function validateRoundRobin(array $participantIds, array $matchups): array
    {
        $participantCount = count($participantIds);
        if (count($matchups) !== intdiv($participantCount * ($participantCount - 1), 2)) {
            throw new InvalidArgumentException('Include one matchup for every pair of eligible participants.');
        }

        $roundCount = $this->roundRobinRoundCount($participantCount);
        $eligible = array_fill_keys($participantIds, true);
        $pairings = [];
        $roundParticipants = [];
        $validated = [];
        foreach ($matchups as $matchup) {
            $home = (int) $matchup['home_team_id'];
            $away = (int) $matchup['away_team_id'];
            $round = (int) ($matchup['round'] ?? 0);
            if ($home === $away || ! isset($eligible[$home], $eligible[$away])) {
                throw new InvalidArgumentException('Each matchup must contain two different eligible participants.');
            }
            if ($round < 1 || $round > $roundCount) {
                throw new InvalidArgumentException("Assign each matchup to a round from 1 to {$roundCount}.");
            }
            $pair = min($home, $away).':'.max($home, $away);
            if (isset($pairings[$pair])) {
                throw new InvalidArgumentException('Each pair of participants can meet only once.');
            }
            if (isset($roundParticipants[$round][$home]) || isset($roundParticipants[$round][$away])) {
                throw new InvalidArgumentException("A participant is assigned more than one matchup in round {$round}.");
            }

            $pairings[$pair] = true;
            $roundParticipants[$round][$home] = true;
            $roundParticipants[$round][$away] = true;
            $validated[] = ['home_team_id' => $home, 'away_team_id' => $away, 'round' => $round];
        }

        return $validated;
    }

    /**
     * Use a fixed-anchor circle rotation, skipping the padded bye for odd rosters.
     * Home/away balances guide orientation without changing each pair's round.
     *
     * @param  list<int>  $participantIds
     * @return list<array{home_team_id: int, away_team_id: int, round: int}>
     */
    public function roundRobinPairings(array $participantIds): array
    {
        $rotation = $participantIds;
        if (count($rotation) % 2 === 1) {
            $rotation[] = null;
        }

        $participantCount = count($rotation);
        $matchups = [];
        $homeCounts = array_fill_keys($participantIds, 0);
        $awayCounts = array_fill_keys($participantIds, 0);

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
                $home = $leftIsHome ? $left : $right;
                $away = $leftIsHome ? $right : $left;
                $matchups[] = ['home_team_id' => $home, 'away_team_id' => $away, 'round' => $round];
                $homeCounts[$home]++;
                $awayCounts[$away]++;
            }

            $fixed = array_shift($rotation);
            $last = array_pop($rotation);
            array_unshift($rotation, $fixed, $last);
        }

        return $matchups;
    }

    /**
     * @return list<int>
     */
    public function seedPositions(int $bracketSize): array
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

    /**
     * @return list<array{int, int}>
     */
    public function openingSeedPairs(int $participantCount, bool $singleByeLast = true): array
    {
        $bracketSize = $this->bracketSize($participantCount);
        $pairs = array_chunk($this->seedPositions($bracketSize), 2);

        if ($singleByeLast && $bracketSize - $participantCount === 1) {
            $pairs[] = array_shift($pairs);
        }

        return $pairs;
    }

    public function bracketSize(int $count): int
    {
        $size = 1;
        while ($size < $count) {
            $size *= 2;
        }

        return $size;
    }

    private function roundRobinRoundCount(int $count): int
    {
        return $count % 2 === 0 ? $count - 1 : $count;
    }

    /**
     * @param  list<int>  $participantIds
     * @param  Collection<int, SportMatch>  $existing
     * @return list<array{home_team_id: int, away_team_id: int, round: int}>
     */
    private function roundRobinDraft(array $participantIds, Collection $existing): array
    {
        $matchups = $existing->where('phase', SportMatch::PHASE_ROUND_ROBIN)->values()
            ->map(fn (SportMatch $match): array => [
                'home_team_id' => $match->home_team_id,
                'away_team_id' => $match->away_team_id,
                'round' => $match->round,
            ])->all();

        try {
            return $this->validateRoundRobin($participantIds, $matchups);
        } catch (InvalidArgumentException) {
            return $this->roundRobinPairings($participantIds);
        }
    }

    /**
     * @param  list<int>  $participantIds
     * @param  Collection<int, SportMatch>  $existing
     * @return list<array{home_team_id: int|null, away_team_id: int|null, bye_slot: string|null}>
     */
    private function eliminationDraft(array $participantIds, Collection $existing, ?string $division): array
    {
        $count = count($participantIds);
        $positions = $this->openingSeedPairs($count);
        $matchesByKey = $existing->where('phase', SportMatch::PHASE_WINNERS_BRACKET)->where('round', 1)->keyBy('bracket_key');
        $prefix = $division === null ? 'W-R1-M' : "{$division}-W-R1-M";
        $openingMatches = array_map(
            fn (int $index): ?SportMatch => $matchesByKey->get($prefix.($index + 1)),
            array_keys($positions),
        );

        if (count($positions) * 2 - $count === 1
            && $openingMatches[0]?->result_type === SportMatch::RESULT_BYE
            && array_all(array_slice($openingMatches, 1), fn (?SportMatch $match): bool => $match?->result_type === SportMatch::RESULT_NORMAL)
        ) {
            $openingMatches[] = array_shift($openingMatches);
        }

        $matchups = [];
        $selected = [];

        foreach ($positions as $index => [$homeSeed, $awaySeed]) {
            $match = $openingMatches[$index];
            $row = ['bye_slot' => $homeSeed > $count ? 'home' : ($awaySeed > $count ? 'away' : null)];
            foreach (['home_team_id' => $homeSeed, 'away_team_id' => $awaySeed] as $side => $seed) {
                $id = $match?->{$side};
                $row[$side] = $seed <= $count && in_array($id, $participantIds, true) && ! isset($selected[$id]) ? $id : null;
                if ($row[$side] !== null) {
                    $selected[$id] = true;
                }
            }
            $matchups[] = $row;
        }

        return $matchups;
    }
}
