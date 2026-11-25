<?php

namespace App\Support;

use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class SportQualificationService
{
    public function __construct(
        private readonly SportStandingsCalculator $standingsCalculator,
    ) {}

    /**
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
        $matches = $sportEvent->matches()
            ->where('phase', SportMatch::PHASE_ROUND_ROBIN)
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

        if ($qualifierCount < 2 || $qualifierCount > $teams->count()) {
            $blockers[] = 'The configured qualifier count must fit the participant count.';
        }

        $standings = $this->standingsCalculator->calculate(
            $teams,
            $matches,
            (int) $sportEvent->win_points,
            (int) $sportEvent->draw_points,
            (int) $sportEvent->loss_points,
            $sportEvent->tie_breakers,
        );
        $provisionalIds = collect($standings)
            ->take(max(0, $qualifierCount))
            ->pluck('team_id')
            ->map(fn (mixed $id): int => (int) $id)
            ->all();
        $relevantTieGroups = collect($standings)
            ->filter(fn (array $row, int $index): bool => $row['tie_group'] !== null && $index < $qualifierCount)
            ->pluck('tie_group')
            ->unique();
        $unresolvedTieGroups = $relevantTieGroups->map(function (string $tieGroup) use ($standings): array {
            return [
                'tie_group' => $tieGroup,
                'team_ids' => collect($standings)
                    ->where('tie_group', $tieGroup)
                    ->pluck('team_id')
                    ->map(fn (mixed $id): int => (int) $id)
                    ->values()
                    ->all(),
            ];
        })->values()->all();

        $standings = collect($standings)->map(function (array $row, int $index) use (
            $qualifierCount,
            $standings,
        ): array {
            $tieCrossesCutoff = $row['tie_group'] !== null
                && collect($standings)
                    ->filter(fn (array $tiedRow): bool => $tiedRow['tie_group'] === $row['tie_group'])
                    ->keys()
                    ->contains(fn (int $tiedIndex): bool => $tiedIndex >= $qualifierCount);

            return [
                ...$row,
                'provisional_status' => $tieCrossesCutoff
                    ? 'tied'
                    : ($index < $qualifierCount ? 'qualified' : 'eliminated'),
            ];
        })->all();

        return [
            'standings' => $standings,
            'provisional_qualified_ids' => $provisionalIds,
            'unresolved_tie_groups' => $unresolvedTieGroups,
            'blockers' => array_values(array_unique($blockers)),
            'can_finalize' => $blockers === [] && $sportEvent->qualification_finalized_at === null,
        ];
    }

    /**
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

            $allTeamIds = $sportEvent->teams()->pluck('id')->map(fn (mixed $id): int => (int) $id);

            if (collect($orderedTeamIds)->diff($allTeamIds)->isNotEmpty()) {
                throw new InvalidArgumentException('Every qualifier must belong to this sport.');
            }

            $this->validateOrdering(collect($preview['standings']), $orderedTeamIds);

            $sportEvent->teams()->update([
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

    public function reset(SportEvent $sportEvent): void
    {
        DB::transaction(function () use ($sportEvent): void {
            $sportEvent = SportEvent::query()->lockForUpdate()->findOrFail($sportEvent->id);

            if ($sportEvent->matches()->whereIn('phase', $this->playoffPhases())->exists()) {
                throw new InvalidArgumentException('Delete or reset playoffs before resetting qualification.');
            }

            $sportEvent->teams()->update([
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
