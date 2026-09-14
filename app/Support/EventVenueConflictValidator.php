<?php

namespace App\Support;

use App\Models\Event;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;

class EventVenueConflictValidator
{
    /**
     * Check if an active event already books the specified venue during the given schedule.
     *
     * @return array{has_conflict: bool, message: ?string, conflicting_event: ?Event}
     */
    public function check(
        ?string $venue,
        CarbonInterface|string|null $startDatetime,
        CarbonInterface|string|null $endDatetime,
        ?int $ignoreEventId = null,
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

        /** @var Event|null $conflictingEvent */
        $conflictingEvent = Event::query()
            ->whereNotIn('status', ['cancelled'])
            ->whereNotNull('venue')
            ->whereRaw('LOWER(TRIM(venue)) = ?', [$normalizedVenue])
            ->when($ignoreEventId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreEventId))
            ->where(function (Builder $query) use ($startDate, $endDate): void {
                $query->whereDate('start_datetime', '<=', $endDate)
                    ->whereDate('end_datetime', '>=', $startDate);
            })
            ->with('organization')
            ->first();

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
