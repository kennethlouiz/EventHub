<?php

namespace App\Support;

use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * Turn provisional round-robin standings into organizer-confirmed playoff seeds.
 * Organizer choices may resolve a tied standings band, but may not skip or reorder
 * already resolved bands. Withdrawn/disqualified entrants cannot qualify.
 */
class SportQualificationService
{
    public function __construct(
        private readonly SportStandingsCalculator $standingsCalculator,
    ) {}

    /**
     * Calculate blockers and tied groups without changing persisted seeds.
     * Unresolved ties touching a qualifying position are returned for organizer
     * resolution; a tie alone is not a blocker to submitting a valid ordered choice.
     *
     * @return array{
     *     standings: list<array<string, mixed>>,
     *     provisional_qualified_ids: list<int>,
     *     unresolved_tie_groups: list<array{tie_group: string, team_ids: list<int>}>,
     *     blockers: list<string>,
     *     can_finalize: bool
     * }
     */
    public function preview(SportEvent $sportEvent): array
    {
        $teams = $sportEvent->teams()->orderBy('id')->get();
        $eligibleTeams = $teams->reject(fn (SportTeam $team): bool => $team->isWithdrawn());
        $matches = $sportEvent->matches()
            ->where('phase', SportMatch::PHASE_ROUND_ROBIN)
            ->where('status', '!=', SportMatch::STATUS_CANCELLED)
            ->get();
        $qualifierCount = (int) $sportEvent->playoff_qualifiers;
        $blockers = [];

        if (! $sportEvent->hasPlayoffs()) {
            $blockers[] = 'This sport is not configured with playoffs.';
        }

        if ($matches->isEmpty()) {
            $blockers[] = 'Generate the initial round-robin fixtures first.';
        } elseif ($matches->contains(fn (SportMatch $match) => $match->status !== SportMatch::STATUS_COMPLETED)) {
            $blockers[] = 'Complete every initial-stage match before finalizing qualification.';
        }

        if ($qualifierCount < 2 || $qualifierCount > $eligibleTeams->count()) {
            $blockers[] = 'The configured qualifier count must fit the participant count.';
        }

        if ($sportEvent->qualification_finalized_at !== null
            && $eligibleTeams->where('qualification_status', SportTeam::QUALIFICATION_QUALIFIED)->count() !== $qualifierCount
            && ! $sportEvent->matches()->whereIn('phase', $this->playoffPhases())->exists()) {
            $blockers[] = 'A qualifier withdrew. Reset qualification and confirm the eligible teams before generating playoffs.';
        }

        $standings = collect($this->standingsCalculator->calculate(
            $teams,
            $matches,
            (int) $sportEvent->win_points,
            (int) $sportEvent->draw_points,
            (int) $sportEvent->loss_points,
            $sportEvent->tie_breakers,
        ));
        $candidates = $standings->where('qualification_status', '!=', SportTeam::QUALIFICATION_DISQUALIFIED);
        $provisionalIds = $candidates
            ->take(max(0, $qualifierCount))
            ->pluck('team_id')
            ->all();
        $unresolvedTieGroups = $candidates->whereNotNull('tie_group')->groupBy('tie_group')
            ->map(fn (Collection $rows, string $tieGroup): array => [
                'tie_group' => $tieGroup,
                'team_ids' => $rows->pluck('team_id')->all(),
            ])
            ->filter(fn (array $group): bool => count($group['team_ids']) > 1 && array_intersect($group['team_ids'], $provisionalIds) !== [])
            ->values();
        $tieGroupsCrossingCutoff = $unresolvedTieGroups
            ->filter(fn (array $group): bool => array_diff($group['team_ids'], $provisionalIds) !== [])
            ->pluck('tie_group')->all();

        $standings = $standings->map(function (array $row) use ($provisionalIds, $tieGroupsCrossingCutoff): array {
            if ($row['qualification_status'] === SportTeam::QUALIFICATION_DISQUALIFIED) {
                return $row;
            }

            return [
                ...$row,
                'provisional_status' => in_array($row['tie_group'], $tieGroupsCrossingCutoff, true)
                    ? 'tied'
                    : (in_array($row['team_id'], $provisionalIds, true) ? 'qualified' : 'eliminated'),
            ];
        })->all();

        return [
            'standings' => $standings,
            'provisional_qualified_ids' => $provisionalIds,
            'unresolved_tie_groups' => $unresolvedTieGroups->all(),
            'blockers' => array_values(array_unique($blockers)),
            'can_finalize' => $blockers === [] && $sportEvent->qualification_finalized_at === null,
        ];
    }

    /**
     * Lock the sport and persist exactly the configured number of unique eligible
     * qualifiers in seed order, clearing prior eligible seeds and any champion.
     * Qualification cannot change after playoff matches exist.
     *
     * @param  list<int>  $orderedTeamIds
     */
    public function finalize(SportEvent $sportEvent, array $orderedTeamIds): void
    {
        DB::transaction(function () use ($sportEvent, $orderedTeamIds): void {
            $sportEvent = SportEvent::query()->lockForUpdate()->findOrFail($sportEvent->id);
            $preview = $this->preview($sportEvent);

            if ($preview['blockers'] !== []) {
                throw new InvalidArgumentException($preview['blockers'][0]);
            }

            if ($sportEvent->matches()->whereIn('phase', $this->playoffPhases())->exists()) {
                throw new InvalidArgumentException('Qualification cannot change after playoff generation.');
            }

            $qualifierCount = (int) $sportEvent->playoff_qualifiers;
            $orderedTeamIds = array_values(array_map('intval', $orderedTeamIds));

            if (count($orderedTeamIds) !== $qualifierCount || count(array_unique($orderedTeamIds)) !== $qualifierCount) {
                throw new InvalidArgumentException("Select exactly {$qualifierCount} unique qualifiers in seed order.");
            }

            $candidates = collect($preview['standings'])->where('qualification_status', '!=', SportTeam::QUALIFICATION_DISQUALIFIED);

            if (collect($orderedTeamIds)->diff($candidates->pluck('team_id'))->isNotEmpty()) {
                throw new InvalidArgumentException('Every qualifier must be an eligible participant in this sport.');
            }

            $this->validateOrdering($candidates, $orderedTeamIds);

            $sportEvent->teams()->eligibleForMatchups()->update([
                'seed' => null,
                'qualification_status' => SportTeam::QUALIFICATION_ELIMINATED,
            ]);

            foreach ($orderedTeamIds as $index => $teamId) {
                $sportEvent->teams()->whereKey($teamId)->update([
                    'seed' => $index + 1,
                    'qualification_status' => SportTeam::QUALIFICATION_QUALIFIED,
                ]);
            }

            $sportEvent->update([
                'qualification_finalized_at' => now(),
                'champion_team_id' => null,
            ]);
        });
    }

    /** Clear eligible qualification/seed/champion state transactionally before playoffs exist. */
    public function reset(SportEvent $sportEvent): void
    {
        DB::transaction(function () use ($sportEvent): void {
            $sportEvent = SportEvent::query()->lockForUpdate()->findOrFail($sportEvent->id);

            if ($sportEvent->matches()->whereIn('phase', $this->playoffPhases())->exists()) {
                throw new InvalidArgumentException('Delete or reset playoffs before resetting qualification.');
            }

            $sportEvent->teams()->eligibleForMatchups()->update([
                'seed' => null,
                'qualification_status' => SportTeam::QUALIFICATION_PENDING,
            ]);
            $sportEvent->update([
                'qualification_finalized_at' => null,
                'champion_team_id' => null,
            ]);
        });
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $standings
     * @param  list<int>  $orderedTeamIds
     */
    private function validateOrdering(Collection $standings, array $orderedTeamIds): void
    {
        $bands = $standings
            ->groupBy(fn (array $row): string => $row['tie_group'] ?? 'team-'.$row['team_id'])
            ->values();
        $remaining = collect($orderedTeamIds);

        foreach ($bands as $band) {
            if ($remaining->isEmpty()) {
                break;
            }

            $bandIds = $band->pluck('team_id')->map(fn (mixed $id): int => (int) $id);
            $takeCount = min($remaining->count(), $bandIds->count());
            $selectedFromBand = $remaining->take($takeCount);

            if ($selectedFromBand->diff($bandIds)->isNotEmpty()) {
                throw new InvalidArgumentException(
                    'Qualifier selection must preserve resolved standings; only unresolved tied teams may be reordered.',
                );
            }

            if ($takeCount === $bandIds->count() && $selectedFromBand->count() !== $bandIds->count()) {
                throw new InvalidArgumentException('A resolved standings band cannot be skipped.');
            }

            $remaining = $remaining->slice($takeCount)->values();
        }

        if ($remaining->isNotEmpty()) {
            throw new InvalidArgumentException('Qualifier selection does not match the standings.');
        }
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
