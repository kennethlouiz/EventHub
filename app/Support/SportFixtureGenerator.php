<?php

namespace App\Support;

use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class SportFixtureGenerator
{
    /**
     * Generate fixtures for a sport event based on its bracket_format.
     *
     * @return Collection<int, SportMatch>
     */
    public function generate(SportEvent $sportEvent, bool $replaceExisting = false): Collection
    {
        $format = $sportEvent->bracket_format ?: 'none';

        if ($format === 'none') {
            throw new InvalidArgumentException('Fixture generation is not available when bracket format is none.');
        }

        $teams = $sportEvent->teams()
            ->orderByRaw('seed is null')
            ->orderBy('seed')
            ->orderBy('id')
            ->get();

        if ($teams->count() < 2) {
            throw new InvalidArgumentException('At least 2 teams are required to generate fixtures.');
        }

        return DB::transaction(function () use ($sportEvent, $format, $teams, $replaceExisting) {
            $existingCount = $sportEvent->matches()->count();

            if ($existingCount > 0 && ! $replaceExisting) {
                throw new InvalidArgumentException('Fixtures already exist. Confirm replace to regenerate.');
            }

            if ($replaceExisting) {
                $sportEvent->matches()->delete();
            }

            $matches = match ($format) {
                'round_robin' => $this->generateRoundRobin($sportEvent, $teams),
                'single_elimination' => $this->generateSingleEliminationRoundOne($sportEvent, $teams),
                default => throw new InvalidArgumentException("Unsupported bracket format [{$format}]."),
            };

            return collect($matches);
        });
    }

    /**
     * When a single-elimination match completes, place the winner into the next round.
     */
    public function advanceWinner(SportMatch $match): void
    {
        $match->loadMissing('sportEvent');
        $sportEvent = $match->sportEvent;

        if (($sportEvent->bracket_format ?: 'none') !== 'single_elimination') {
            return;
        }

        if ($match->status !== SportMatch::STATUS_COMPLETED) {
            return;
        }

        $winnerId = $match->winnerTeamId();

        if ($winnerId === null) {
            return;
        }

        $roundMatches = $sportEvent->matches()
            ->where('round', $match->round)
            ->orderBy('id')
            ->get();

        $position = $roundMatches->search(fn (SportMatch $item) => $item->id === $match->id);

        if ($position === false) {
            return;
        }

        // Final already decided.
        if ($roundMatches->count() === 1 && $match->home_team_id !== null && $match->away_team_id !== null) {
            $nextRoundExists = $sportEvent->matches()->where('round', '>', $match->round)->exists();
            $incompleteSiblings = $roundMatches->contains(
                fn (SportMatch $item) => $item->id !== $match->id && $item->status !== SportMatch::STATUS_COMPLETED,
            );

            if (! $nextRoundExists && ! $incompleteSiblings && $roundMatches->count() === 1) {
                return;
            }
        }

        if ($roundMatches->count() === 1) {
            return;
        }

        $nextRound = $match->round + 1;
        $nextSlot = intdiv((int) $position, 2);
        $isHomeSlot = ((int) $position % 2) === 0;

        $nextMatch = $this->resolveNextRoundMatch($sportEvent, $nextRound, $nextSlot);

        $nextMatch->update($isHomeSlot
            ? ['home_team_id' => $winnerId]
            : ['away_team_id' => $winnerId]
        );
    }

    private function resolveNextRoundMatch(SportEvent $sportEvent, int $nextRound, int $nextSlot): SportMatch
    {
        $nextRoundMatches = $sportEvent->matches()
            ->where('round', $nextRound)
            ->orderBy('id')
            ->get();

        while ($nextRoundMatches->count() <= $nextSlot) {
            $created = $sportEvent->matches()->create([
                'round' => $nextRound,
                'status' => SportMatch::STATUS_SCHEDULED,
            ]);
            $nextRoundMatches->push($created);
        }

        return $nextRoundMatches[$nextSlot];
    }

    /**
     * @param  Collection<int, SportTeam>  $teams
     * @return list<SportMatch>
     */
    private function generateRoundRobin(SportEvent $sportEvent, Collection $teams): array
    {
        $teamList = $teams->values();
        $matches = [];
        $round = 1;
        $pairIndex = 0;
        $pairsPerRound = max(1, intdiv($teamList->count(), 2));

        for ($i = 0; $i < $teamList->count(); $i++) {
            for ($j = $i + 1; $j < $teamList->count(); $j++) {
                $matches[] = $sportEvent->matches()->create([
                    'home_team_id' => $teamList[$i]->id,
                    'away_team_id' => $teamList[$j]->id,
                    'round' => $round,
                    'status' => SportMatch::STATUS_SCHEDULED,
                ]);

                $pairIndex++;

                if ($pairIndex % $pairsPerRound === 0) {
                    $round++;
                }
            }
        }

        return $matches;
    }

    /**
     * @param  Collection<int, SportTeam>  $teams
     * @return list<SportMatch>
     */
    private function generateSingleEliminationRoundOne(SportEvent $sportEvent, Collection $teams): array
    {
        $ordered = $teams->values();
        $count = $ordered->count();
        $bracketSize = 1;

        while ($bracketSize < $count) {
            $bracketSize *= 2;
        }

        /** @var list<SportTeam|null> $slots */
        $slots = $ordered->all();

        while (count($slots) < $bracketSize) {
            $slots[] = null;
        }

        $matches = [];

        for ($i = 0; $i < $bracketSize; $i += 2) {
            $home = $slots[$i];
            $away = $slots[$i + 1];

            $attributes = [
                'home_team_id' => $home?->id,
                'away_team_id' => $away?->id,
                'round' => 1,
                'status' => SportMatch::STATUS_SCHEDULED,
            ];

            if ($home !== null && $away === null) {
                $attributes['status'] = SportMatch::STATUS_COMPLETED;
                $attributes['home_score'] = 1;
                $attributes['away_score'] = 0;
            } elseif ($away !== null && $home === null) {
                $attributes['status'] = SportMatch::STATUS_COMPLETED;
                $attributes['home_score'] = 0;
                $attributes['away_score'] = 1;
            }

            $match = $sportEvent->matches()->create($attributes);
            $matches[] = $match;
        }

        foreach ($matches as $match) {
            if ($match->status === SportMatch::STATUS_COMPLETED) {
                $this->advanceWinner($match->fresh(['sportEvent']));
            }
        }

        return $matches;
    }
}
