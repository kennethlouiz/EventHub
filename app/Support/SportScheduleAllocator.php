<?php

namespace App\Support;

use App\Models\SportEvent;
use App\Models\SportMatch;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use InvalidArgumentException;

class SportScheduleAllocator
{
    public function __construct(
        private readonly SportScheduleConflictValidator $conflictValidator,
    ) {}

    /**
     * @param  Collection<int, SportMatch>  $matches
     */
    public function allocate(SportEvent $sportEvent, Collection $matches): void
    {
        if (
            ! $sportEvent->schedule_start_time
            || ! $sportEvent->schedule_end_time
        ) {
            return;
        }

        $sportEvent->loadMissing('event');
        $venues = collect($sportEvent->schedule_venues ?? [])
            ->filter(fn (mixed $venue): bool => is_string($venue) && trim($venue) !== '')
            ->values();

        if ($venues->isEmpty()) {
            $fallbackVenue = $sportEvent->sport_venue ?: $sportEvent->event->venue;

            if ($fallbackVenue) {
                $venues->push($fallbackVenue);
            }
        }

        if ($venues->isEmpty()) {
            $venues->push($sportEvent->sport_venue ?: $sportEvent->event->venue ?: 'Venue TBA');
        }

        $slots = $this->slots(
            $sportEvent,
            $venues->all(),
            $sportEvent->schedule_start_time ?: '08:00',
            $sportEvent->schedule_end_time ?: '18:00',
        );

        if ($slots->isEmpty()) {
            throw new InvalidArgumentException('The configured event dates and daily schedule window contain no usable match slots.');
        }

        $duration = max(1, (int) $sportEvent->match_duration_minutes);
        $roundFloor = null;

        foreach ($matches->groupBy('round')->sortKeys() as $round => $roundMatches) {
            $roundMatches = $roundMatches->where('status', '!=', SportMatch::STATUS_CANCELLED);

            if ($roundMatches->isEmpty()) {
                continue;
            }

            $orderedMatches = ((int) $round % 2 === 0)
                ? $roundMatches->reverse()->values()
                : $roundMatches->values();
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
                        "The configured dates, venues, and rest window cannot fit every match in round {$round}.",
                    );
                }

                $match->update([
                    'scheduled_at' => $slot['scheduled_at'],
                    'venue' => $slot['venue'],
                ]);
                $latestStart = $latestStart === null || $slot['scheduled_at']->greaterThan($latestStart)
                    ? $slot['scheduled_at']
                    : $latestStart;
            }

            if ($latestStart !== null) {
                $roundFloor = $latestStart->addMinutes($duration);
            }
        }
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
        $date = $eventStart->startOfDay();
        $lastDate = $eventEnd->startOfDay();
        $duration = max(1, (int) $sportEvent->match_duration_minutes);
        $slots = collect();

        while ($date->lessThanOrEqualTo($lastDate)) {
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
