<?php

namespace App\Support;

use App\Models\SportEvent;
use App\Models\SportMatch;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * Greedily allocate pending fixtures into configured daily venue windows.
 * Candidate starts are spaced fifteen minutes apart; each candidate is checked
 * against existing matches and participant rest requirements within this sport.
 */
class SportScheduleAllocator
{
    /** Schedule only matches that do not have a date yet; keep manual edits. */
    public const MODE_FILL = 'fill';

    /** Clear pending matches first, then schedule them all again. */
    public const MODE_RESET = 'reset';

    public const DEFAULT_START_TIME = '08:00';

    public const DEFAULT_END_TIME = '18:00';

    public function __construct(
        private readonly SportScheduleConflictValidator $conflictValidator,
        private readonly SportByeResolver $byeResolver,
    ) {}

    /**
     * Assign dates, times and venues to pending matches, stage by stage and round by round.
     *
     * Matches that keep their schedule (completed, in progress, or manually scheduled in
     * fill mode) still block their slots and push later rounds back.
     * Reset clears only scheduled matches, and known bye slots are not assigned.
     * Writes run in one transaction so an unplaceable match rolls back the allocation;
     * this method does not acquire a sport-level lock to serialize concurrent schedulers.
     *
     * @param  Collection<int, SportMatch>  $matches
     * @return int Number of matches that received a new schedule.
     *
     * @throws InvalidArgumentException When the configured window cannot fit every match.
     */
    public function allocate(SportEvent $sportEvent, Collection $matches, string $mode = self::MODE_FILL): int
    {
        $sportEvent->loadMissing('event');

        $startTime = $this->normalizeTime($sportEvent->schedule_start_time, self::DEFAULT_START_TIME);
        $endTime = $this->normalizeTime($sportEvent->schedule_end_time, self::DEFAULT_END_TIME);
        $venues = $this->venues($sportEvent);
        $duration = max(1, (int) $sportEvent->match_duration_minutes);

        $slots = $this->slots($sportEvent, $venues, $startTime, $endTime);

        if ($slots->isEmpty()) {
            $windowMinutes = CarbonImmutable::parse($startTime)->diffInMinutes(CarbonImmutable::parse($endTime));

            throw new InvalidArgumentException(
                $windowMinutes < $duration
                    ? "The daily window ({$startTime} to {$endTime}) is shorter than a {$duration}-minute match."
                    : 'The event dates leave no usable match slots.',
            );
        }

        $byeMatchIds = array_keys($this->byeResolver->byeSlots($sportEvent->matches()->get()));

        $groups = $matches
            ->where('status', '!=', SportMatch::STATUS_CANCELLED)
            ->groupBy(fn (SportMatch $match): string => sprintf(
                '%d-%03d',
                $this->stage($sportEvent, $match),
                (int) $match->round,
            ))
            ->sortKeys();

        return DB::transaction(function () use ($sportEvent, $groups, $slots, $duration, $mode, $byeMatchIds): int {
            $scheduledCount = 0;
            $roundFloor = null;

            foreach ($groups as $roundMatches) {
                $pending = $roundMatches
                    ->filter(fn (SportMatch $match): bool => $this->isReschedulable($match) && ! in_array($match->id, $byeMatchIds, true))
                    ->values();

                if ($mode === self::MODE_RESET) {
                    $roundMatches
                        ->filter(fn (SportMatch $match): bool => $this->isReschedulable($match))
                        ->each(fn (SportMatch $match): bool => $match->update([
                            'scheduled_at' => null,
                            'venue' => null,
                        ]));
                }

                $toSchedule = $pending
                    ->filter(fn (SportMatch $match): bool => $match->scheduled_at === null)
                    ->values();
                $roundNumber = (int) $roundMatches->first()->round;
                $keptEnd = $this->latestEnd($roundMatches, $duration);

                if ($toSchedule->isEmpty()) {
                    $roundFloor = $this->laterOf($roundFloor, $keptEnd);

                    continue;
                }

                $orderedMatches = $roundNumber % 2 === 0
                    ? $toSchedule->reverse()->values()
                    : $toSchedule;
                $latestStart = null;

                foreach ($orderedMatches as $match) {
                    $slot = $slots->first(function (array $slot) use ($sportEvent, $match, $roundFloor): bool {
                        if ($roundFloor && $slot['scheduled_at']->lessThan($roundFloor)) {
                            return false;
                        }

                        return $this->conflictValidator->conflicts(
                            $sportEvent,
                            $match->home_team_id,
                            $match->away_team_id,
                            $slot['scheduled_at'],
                            $slot['venue'],
                            $match->id,
                        ) === [];
                    });

                    if ($slot === null) {
                        throw new InvalidArgumentException(
                            "The configured dates, venues, and rest window cannot fit every match in round {$roundNumber}.",
                        );
                    }

                    $match->update([
                        'scheduled_at' => $slot['scheduled_at'],
                        'venue' => $slot['venue'],
                    ]);
                    $scheduledCount++;
                    $latestStart = $latestStart === null || $slot['scheduled_at']->greaterThan($latestStart)
                        ? $slot['scheduled_at']
                        : $latestStart;
                }

                $roundFloor = $this->laterOf(
                    $this->laterOf($roundFloor, $keptEnd),
                    $latestStart?->addMinutes($duration),
                );
            }

            return $scheduledCount;
        });
    }

    /**
     * Matches that have not started can be moved; everything else keeps its time.
     */
    private function isReschedulable(SportMatch $match): bool
    {
        return $match->status === SportMatch::STATUS_SCHEDULED;
    }

    /**
     * Round-robin matches come before playoff matches whose round numbers restart at 1.
     */
    private function stage(SportEvent $sportEvent, SportMatch $match): int
    {
        return $sportEvent->hasPlayoffs() && $match->phase !== SportMatch::PHASE_ROUND_ROBIN ? 1 : 0;
    }

    /**
     * @param  Collection<int, SportMatch>  $matches
     */
    private function latestEnd(Collection $matches, int $duration): ?CarbonImmutable
    {
        $latest = null;

        foreach ($matches as $match) {
            if ($match->scheduled_at === null) {
                continue;
            }

            $end = CarbonImmutable::instance($match->scheduled_at)
                ->timezone(config('app.timezone'))
                ->addMinutes($duration);
            $latest = $this->laterOf($latest, $end);
        }

        return $latest;
    }

    private function laterOf(?CarbonImmutable $first, ?CarbonImmutable $second): ?CarbonImmutable
    {
        if ($first === null || $second === null) {
            return $first ?? $second;
        }

        return $second->greaterThan($first) ? $second : $first;
    }

    private function normalizeTime(?string $time, string $default): string
    {
        return $time ? substr($time, 0, 5) : $default;
    }

    /**
     * @return list<string>
     */
    private function venues(SportEvent $sportEvent): array
    {
        $venues = collect($sportEvent->schedule_venues ?? [])
            ->filter(fn (mixed $venue): bool => is_string($venue) && trim($venue) !== '')
            ->values();

        if ($venues->isEmpty()) {
            $venues->push($sportEvent->sport_venue ?: $sportEvent->event->venue ?: 'Venue TBA');
        }

        return $venues->all();
    }

    /**
     * @param  list<string>  $venues
     * @return Collection<int, array{scheduled_at: CarbonImmutable, venue: string}>
     */
    private function slots(
        SportEvent $sportEvent,
        array $venues,
        string $startTime,
        string $endTime,
    ): Collection {
        $timezone = config('app.timezone');
        $eventStart = CarbonImmutable::instance($sportEvent->event->start_datetime)->timezone($timezone);
        $eventEnd = CarbonImmutable::instance($sportEvent->event->end_datetime)->timezone($timezone);
        $date = $sportEvent->event->effectiveGamesStartDate() ?? $eventStart->startOfDay();
        $lastDate = $eventEnd->startOfDay();
        $duration = max(1, (int) $sportEvent->match_duration_minutes);
        $slots = collect();

        while ($date->lessThanOrEqualTo($lastDate)) {
            if ($sportEvent->event->schedule_mode === 'specific_days' && ! $sportEvent->event->occursOn($date)) {
                $date = $date->addDay();

                continue;
            }
            $windowStart = CarbonImmutable::parse(
                $date->toDateString().' '.$startTime,
                $timezone,
            );
            $windowEnd = CarbonImmutable::parse(
                $date->toDateString().' '.$endTime,
                $timezone,
            );

            for (
                $candidate = $windowStart;
                $candidate->addMinutes($duration)->lessThanOrEqualTo($windowEnd);
                $candidate = $candidate->addMinutes(15)
            ) {
                if ($sportEvent->event->schedule_mode === 'specific_days' && ! $sportEvent->event->containsScheduleWindow($candidate, $candidate->addMinutes($duration))) {
                    continue;
                }
                foreach ($venues as $venue) {
                    $slots->push([
                        'scheduled_at' => $candidate,
                        'venue' => $venue,
                    ]);
                }
            }

            $date = $date->addDay();
        }

        return $slots;
    }
}
