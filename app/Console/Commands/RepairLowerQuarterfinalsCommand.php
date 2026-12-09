<?php

namespace App\Console\Commands;

use App\Events\CompetitionUpdated;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\SportScheduleConflictValidator;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * Preview or explicitly apply a narrow seven-team double-elimination crossover repair.
 *
 * --apply enables transactional persistence and an update broadcast; the default
 * path previews. This is not a general tournament regeneration/repair command.
 */
#[Signature('sports:repair-lower-quarterfinals
    {sport-event-id : The sport ID from the tournament workspace}
    {--pair=* : Desired opponents as "Team A|Team B"; supply both quarterfinal pairs}
    {--apply : Save the crossover for the two unplayed quarterfinals}')]
#[Description('Preview or repair the lower-quarterfinal crossover in an existing seven-team double-elimination bracket')]
class RepairLowerQuarterfinalsCommand extends Command
{
    public function handle(SportScheduleConflictValidator $scheduleConflicts): int
    {
        $sportEventId = filter_var($this->argument('sport-event-id'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);

        if ($sportEventId === false) {
            $this->error('Enter a valid sport event ID.');

            return self::FAILURE;
        }

        $apply = (bool) $this->option('apply');

        try {
            $updatedEventId = $apply
                ? DB::transaction(fn (): ?int => $this->repair($sportEventId, true, $scheduleConflicts))
                : $this->repair($sportEventId, false, $scheduleConflicts);
        } catch (InvalidArgumentException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        if ($updatedEventId !== null) {
            CompetitionUpdated::dispatch($updatedEventId);
            $this->info('Lower quarterfinals corrected.');
        }

        return self::SUCCESS;
    }

    private function repair(int $sportEventId, bool $apply, SportScheduleConflictValidator $scheduleConflicts): ?int
    {
        $sport = SportEvent::query()
            ->when($apply, fn ($query) => $query->lockForUpdate())
            ->find($sportEventId);

        if ($sport === null) {
            throw new InvalidArgumentException("Sport event #{$sportEventId} was not found.");
        }

        if ($sport->bracket_format !== 'double_elimination' && ! ($sport->hasPlayoffs() && $sport->playoff_format === 'double_elimination')) {
            throw new InvalidArgumentException('Select a double-elimination tournament.');
        }

        $matches = $sport->matches()->orderBy('id')->when($apply, fn ($query) => $query->lockForUpdate())->get();
        $playoffMatches = $matches->filter(fn (SportMatch $match): bool => $match->isPlayoff());
        $opening = $this->bracketRound($playoffMatches, 'W', 1, 4);
        $openingTeams = $opening->flatMap(fn (SportMatch $match): array => [$match->home_team_id, $match->away_team_id])->filter();
        $grandFinal = $playoffMatches->firstWhere('phase', SportMatch::PHASE_GRAND_FINAL);

        if ($playoffMatches->count() !== 14 || $openingTeams->count() !== 7 || $openingTeams->unique()->count() !== 7
            || $opening->where('result_type', SportMatch::RESULT_BYE)->count() !== 1 || $grandFinal?->bracket_key !== 'GF-1') {
            throw new InvalidArgumentException('Expected a generated seven-team double-elimination bracket with one opening bye.');
        }

        [$upperFirst, $upperSecond] = $this->bracketRound($playoffMatches, 'W', 2, 2);
        [$lowerFirst, $lowerSecond] = $this->bracketRound($playoffMatches, 'L', 1, 2);
        [$first, $second] = $this->bracketRound($playoffMatches, 'L', 2, 2);
        [$lowerSemifinal] = $this->bracketRound($playoffMatches, 'L', 3, 1);
        [$lowerFinal] = $this->bracketRound($playoffMatches, 'L', 4, 1);
        [$upperFinal] = $this->bracketRound($playoffMatches, 'W', 3, 1);

        $quarterfinalIds = [$first->id, $second->id];
        $loserDestinations = [$upperFirst->loser_to_match_id, $upperSecond->loser_to_match_id];
        $alreadyCorrected = $loserDestinations === array_reverse($quarterfinalIds);
        $upperLoserIds = [$upperFirst->loserTeamId(), $upperSecond->loserTeamId()];
        $lowerWinnerIds = [$lowerFirst->winnerTeamId(), $lowerSecond->winnerTeamId()];
        $teamIds = [...$upperLoserIds, ...$lowerWinnerIds];

        if ((! $alreadyCorrected && $loserDestinations !== $quarterfinalIds)
            || $upperFirst->loser_to_slot !== 'away' || $upperSecond->loser_to_slot !== 'away'
            || in_array(null, $teamIds, true) || count(array_unique($teamIds)) !== 4 || array_diff($teamIds, $openingTeams->all()) !== []
            || [$first->home_team_id, $second->home_team_id] !== $lowerWinnerIds
            || [$first->away_team_id, $second->away_team_id] !== ($alreadyCorrected ? array_reverse($upperLoserIds) : $upperLoserIds)) {
            throw new InvalidArgumentException('The saved quarterfinal teams or loser destinations do not match the feeder results.');
        }

        $advancement = [
            [$lowerFirst, $first, 'home'], [$lowerSecond, $second, 'home'],
            [$first, $lowerSemifinal, 'home'], [$second, $lowerSemifinal, 'away'],
            [$lowerSemifinal, $lowerFinal, 'home'], [$lowerFinal, $grandFinal, 'away'],
        ];

        foreach ($advancement as [$feeder, $destination, $slot]) {
            if ($feeder->winner_to_match_id !== $destination->id || $feeder->winner_to_slot !== $slot) {
                throw new InvalidArgumentException('The saved lower-bracket advancement links do not match this bracket shape.');
            }
        }

        foreach ([$first, $second] as $quarterfinal) {
            if ($matches->where('winner_to_match_id', $quarterfinal->id)->count() !== 1
                || $matches->where('loser_to_match_id', $quarterfinal->id)->count() !== 1) {
                throw new InvalidArgumentException('A lower quarterfinal has unexpected feeder matches.');
            }
        }

        if ($alreadyCorrected && $this->option('pair') === []) {
            $this->info('The lower quarterfinals are already correct.');

            return null;
        }

        $teams = $sport->teams()->whereKey($teamIds)->pluck('name', 'id');

        if ($teams->count() !== count($teamIds)) {
            throw new InvalidArgumentException('A quarterfinal team does not belong to this tournament.');
        }

        $awayTeamChanges = [$first->id => $upperLoserIds[1], $second->id => $upperLoserIds[0]];
        if ($this->option('pair') !== []) {
            $awayTeamChanges = $this->requestedOpponents(collect([$first, $second]), $teams, $upperLoserIds);
            if ($awayTeamChanges === [$first->id => $first->away_team_id, $second->id => $second->away_team_id]) {
                $this->info('The requested lower-quarterfinal pairings are already saved.');

                return null;
            }
        }
        $sport->load('event');
        $this->line("#{$sport->id} {$sport->event->title} · {$sport->sport_type}");
        $this->table(['Fixture', 'Saved pairing', 'Proposed pairing'], collect([$first, $second])
            ->map(fn (SportMatch $match): array => [
                $match->bracket_key,
                $teams[$match->home_team_id].' vs '.$teams[$match->away_team_id],
                $teams[$match->home_team_id].' vs '.$teams[$awayTeamChanges[$match->id]],
            ])->all());

        foreach ([$first, $second, $lowerSemifinal, $lowerFinal, $grandFinal] as $match) {
            if ($match->status !== SportMatch::STATUS_SCHEDULED
                || $match->result_type !== SportMatch::RESULT_NORMAL
                || $match->home_score !== null || $match->away_score !== null
                || $match->awarded_winner_team_id !== null || ! empty($match->score_details)) {
                throw new InvalidArgumentException("{$match->bracket_key} has started, has a result, or is no longer scheduled.");
            }
        }

        if ($upperFinal->loser_to_match_id !== $lowerFinal->id || $upperFinal->loser_to_slot !== 'away'
            || $upperFinal->winner_to_match_id !== $grandFinal->id || $upperFinal->winner_to_slot !== 'home'
            || $lowerFinal->away_team_id !== $upperFinal->loserTeamId()
            || $grandFinal->home_team_id !== $upperFinal->winnerTeamId()) {
            throw new InvalidArgumentException('The saved upper-final advancement does not match its result.');
        }

        if ($lowerSemifinal->home_team_id !== null || $lowerSemifinal->away_team_id !== null
            || $lowerFinal->home_team_id !== null
            || $grandFinal->away_team_id !== null || $sport->champion_team_id !== null) {
            throw new InvalidArgumentException('The lower bracket has already advanced beyond the quarterfinals.');
        }

        foreach ([$first, $second] as $quarterfinal) {
            $conflicts = $scheduleConflicts->newConflictsAfterAwayTeamChanges($sport, $quarterfinal, $awayTeamChanges);

            if ($conflicts !== []) {
                throw new InvalidArgumentException("{$quarterfinal->bracket_key} would have a scheduling conflict. ".implode(' ', $conflicts));
            }
        }

        if (! $apply) {
            $this->info('Both fixtures are eligible. Rerun with --apply to save the proposed pairings.');

            return null;
        }

        $upperFirst->update(['loser_to_match_id' => array_search($upperLoserIds[0], $awayTeamChanges, true)]);
        $upperSecond->update(['loser_to_match_id' => array_search($upperLoserIds[1], $awayTeamChanges, true)]);
        $first->update(['away_team_id' => $awayTeamChanges[$first->id]]);
        $second->update(['away_team_id' => $awayTeamChanges[$second->id]]);

        return $sport->event_id;
    }

    /**
     * @param  Collection<int, SportMatch>  $fixtures
     * @param  Collection<int, string>  $teams
     * @param  list<int>  $upperLoserIds
     * @return array<int, int>
     */
    private function requestedOpponents(Collection $fixtures, Collection $teams, array $upperLoserIds): array
    {
        $pairs = $this->option('pair');
        if (count($pairs) !== 2) {
            throw new InvalidArgumentException('Supply both desired pairings using --pair="Team A|Team B" twice.');
        }

        $requested = [];
        $used = [];
        foreach ($pairs as $pair) {
            $names = array_map('trim', explode('|', $pair));
            if (count($names) !== 2 || in_array('', $names, true)) {
                throw new InvalidArgumentException('Each pairing must contain two team names separated by |.');
            }

            $ids = [];
            foreach ($names as $name) {
                $matching = $teams->filter(fn (string $team): bool => strcasecmp($team, $name) === 0);
                if ($matching->count() !== 1) {
                    throw new InvalidArgumentException("Choose a unique quarterfinal team name: {$name}.");
                }
                $ids[] = (int) $matching->keys()->first();
            }

            $fixture = $fixtures->first(fn (SportMatch $match): bool => in_array($match->home_team_id, $ids, true));
            $opponents = array_values(array_intersect($ids, $upperLoserIds));
            if ($fixture === null || count($opponents) !== 1 || count(array_unique($ids)) !== 2
                || array_intersect($ids, $used) !== []) {
                throw new InvalidArgumentException('Each pairing must use one lower-bracket winner and one upper-semifinal loser, with each team used once.');
            }
            $requested[$fixture->id] = $opponents[0];
            $used = [...$used, ...$ids];
        }

        return $fixtures->mapWithKeys(fn (SportMatch $match): array => [$match->id => $requested[$match->id]])->all();
    }

    /**
     * @param  Collection<int, SportMatch>  $matches
     * @return Collection<int, SportMatch>
     */
    private function bracketRound(Collection $matches, string $prefix, int $round, int $expectedCount): Collection
    {
        $phase = $prefix === 'W' ? SportMatch::PHASE_WINNERS_BRACKET : SportMatch::PHASE_LOSERS_BRACKET;
        $roundMatches = $matches->where('phase', $phase)->where('round', $round)->sortBy('bracket_key')->values();
        $expectedKeys = array_map(fn (int $number): string => "{$prefix}-R{$round}-M{$number}", range(1, $expectedCount));

        if ($roundMatches->pluck('bracket_key')->all() !== $expectedKeys) {
            throw new InvalidArgumentException("Unexpected match structure in {$prefix}-R{$round}.");
        }

        return $roundMatches;
    }
}
