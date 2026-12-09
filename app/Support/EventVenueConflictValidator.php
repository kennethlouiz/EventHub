<?php

namespace App\Support;

use App\Models\Event;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;

/** Check shared venue booking by event dates rather than match-level time intervals. */
class EventVenueConflictValidator
{
    /**
     * Check if an active event already books the specified venue during the given schedule.
     * Match normalized venue names against verified published/ongoing/completed events.
     * Shared selected days conflict even when clock times differ. Midnight end dates
     * exclude the next day. Missing/invalid dates return no conflict, leaving field
     * validity to the caller; this query does not lock or reserve a venue.
     *
     * @return array{has_conflict: bool, message: ?string, conflicting_event: ?Event}
     */
    public function check(
        ?string $venue,
        CarbonInterface|string|null $startDatetime,
        CarbonInterface|string|null $endDatetime,
        ?int $ignoreEventId = null,
        ?array $scheduleDays = null,
    ): array {
        if ($venue === null || trim($venue) === '') {
            return [
                'has_conflict' => false,
                'message' => null,
                'conflicting_event' => null,
            ];
        }

        if ($startDatetime === null || $endDatetime === null) {
            return [
                'has_conflict' => false,
                'message' => null,
                'conflicting_event' => null,
            ];
        }

        $timezone = config('app.timezone', 'Asia/Manila');

        try {
            $start = $startDatetime instanceof CarbonInterface
                ? CarbonImmutable::instance($startDatetime)->timezone($timezone)
                : CarbonImmutable::parse($startDatetime, $timezone);

            $end = $endDatetime instanceof CarbonInterface
                ? CarbonImmutable::instance($endDatetime)->timezone($timezone)
                : CarbonImmutable::parse($endDatetime, $timezone);
        } catch (\Throwable) {
            return [
                'has_conflict' => false,
                'message' => null,
                'conflicting_event' => null,
            ];
        }

        $startDate = $start->toDateString();
        $endDate = $end->toDateString();

        if ($end->format('H:i:s') === '00:00:00' && $end->greaterThan($start)) {
            $endDate = $end->subSecond()->toDateString();
        }

        $normalizedVenue = mb_strtolower(trim($venue));

        $candidateDates = $scheduleDays === null ? null : collect($scheduleDays)->pluck('date')->filter(fn ($date) => is_string($date))->all();
        /** @var Event|null $conflictingEvent */
        $conflictingEvent = Event::query()
            ->where('verification_status', 'verified')
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->whereNotNull('venue')
            ->whereRaw('LOWER(TRIM(venue)) = ?', [$normalizedVenue])
            ->when($ignoreEventId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreEventId))
            ->whereDate('start_datetime', '<=', $endDate)
            ->whereDate('end_datetime', '>=', $startDate)
            ->with('organization')
            ->get()
            ->first(function (Event $event) use ($candidateDates, $startDate, $endDate): bool {
                if ($candidateDates !== null) {
                    foreach ($candidateDates as $date) {
                        if ($event->occursOn($date)) {
                            return true;
                        }
                    }

                    return false;
                }
                if ($event->schedule_mode === 'specific_days') {
                    return collect($event->scheduleDaysPayload())->contains(fn (array $day): bool => $day['date'] >= $startDate && $day['date'] <= $endDate);
                }

                return true;
            });

        if (! $conflictingEvent) {
            return [
                'has_conflict' => false,
                'message' => null,
                'conflicting_event' => null,
            ];
        }

        $existingStart = CarbonImmutable::instance($conflictingEvent->start_datetime)->timezone($timezone);
        $existingEnd = CarbonImmutable::instance($conflictingEvent->end_datetime)->timezone($timezone);

        $existingStartDate = $existingStart->toDateString();
        $existingEndDate = $existingEnd->toDateString();
        if ($existingEnd->format('H:i:s') === '00:00:00' && $existingEnd->greaterThan($existingStart)) {
            $existingEndDate = $existingEnd->subSecond()->toDateString();
        }

        $dateDescription = $existingStartDate === $existingEndDate
            ? $existingStart->format('M j, Y')
            : $existingStart->format('M j, Y').' – '.$existingEnd->format('M j, Y');

        $message = "The venue '{$conflictingEvent->venue}' is already booked for '{$conflictingEvent->title}' on {$dateDescription}.";

        return [
            'has_conflict' => true,
            'message' => $message,
            'conflicting_event' => $conflictingEvent,
        ];
    }
}
