<?php

namespace App\Support;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Normalize and validate continuous versus selected-day event schedules.
 *
 * Shared by event requests and venue checks. Schedule-day wall clocks use the
 * application timezone; outer start/end bounds are not continuous availability
 * when the event specifies selected days.
 */
class EventSchedule
{
    public static function prepare(FormRequest $request): void
    {
        $event = $request->route('event');
        $mode = $request->input('schedule_mode', $event instanceof Event ? $event->schedule_mode : 'continuous');
        if ($mode !== 'specific_days') {
            $request->merge(['schedule_mode' => $mode, 'schedule_days' => []]);

            return;
        }
        $days = $request->input('schedule_days', $event instanceof Event ? $event->scheduleDaysPayload() : []);
        $request->merge(['schedule_mode' => $mode, 'schedule_days' => $days]);
        if (! is_array($days) || $days === []) {
            return;
        }
        $valid = collect($days)->filter(fn ($day) => is_array($day) && isset($day['date'], $day['start_time'], $day['end_time']) && is_string($day['date']) && is_string($day['start_time']) && is_string($day['end_time']))->sortBy('date')->values();
        if ($valid->count() === count($days)) {
            $request->merge([
                'start_datetime' => $valid->first()['date'].' '.$valid->first()['start_time'],
                'end_datetime' => $valid->last()['date'].' '.$valid->last()['end_time'],
            ]);
        }
    }

    /** @return array<string, mixed> */
    public static function rules(): array
    {
        return [
            'schedule_mode' => ['required', 'in:continuous,specific_days'],
            'games_start_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'schedule_days' => ['array', 'max:366', 'required_if:schedule_mode,specific_days'],
            'schedule_days.*' => ['array:date,start_time,end_time'],
            'schedule_days.*.date' => ['required', 'date_format:Y-m-d', 'distinct'],
            'schedule_days.*.start_time' => ['required', 'date_format:H:i'],
            'schedule_days.*.end_time' => ['required', 'date_format:H:i'],
        ];
    }

    public static function validate(FormRequest $request, Validator $validator): void
    {
        if ($validator->errors()->isNotEmpty()) {
            return;
        }
        foreach ($request->input('schedule_mode') === 'specific_days' ? $request->input('schedule_days', []) : [] as $index => $day) {
            if ($day['end_time'] <= $day['start_time']) {
                $validator->errors()->add("schedule_days.$index.end_time", 'The end time must be after the start time on the same day.');
            }
        }
        $event = $request->route('event');
        CompetitionGamesSchedule::validate($request, $validator);
        if (! $event instanceof Event || ($event->schedule_mode !== 'specific_days' && $request->input('schedule_mode') !== 'specific_days') || $validator->errors()->isNotEmpty()) {
            return;
        }
        $candidate = new Event([
            'schedule_mode' => $request->input('schedule_mode'),
            'schedule_days' => $request->input('schedule_days'),
            'start_datetime' => $request->input('start_datetime'),
            'end_datetime' => $request->input('end_datetime'),
        ]);
        foreach ($event->attendanceSessions()->where('is_system', false)->whereDate('session_date', '>=', today())->get() as $session) {
            $date = $session->session_date->format('Y-m-d');
            $invalidTime = $session->start_time !== null && $session->end_time !== null
                && ! $candidate->containsScheduleWindow($date.' '.$session->start_time, $date.' '.$session->end_time);
            if (! $candidate->occursOn($session->session_date) || $invalidTime) {
                $validator->errors()->add('schedule_days', 'Adjust future attendance sessions before removing their event day.');
                break;
            }
        }
        foreach ($event->sportEvents()->with(['matches' => fn ($query) => $query->whereNotIn('status', ['completed', 'cancelled'])->whereNotNull('scheduled_at')])->get() as $sport) {
            foreach ($sport->matches as $match) {
                if (! $candidate->containsScheduleWindow($match->scheduled_at, $match->scheduled_at->copy()->addMinutes(max(1, (int) $sport->match_duration_minutes)))) {
                    $validator->errors()->add('schedule_days', 'Adjust unfinished matches before changing their event day or time.');

                    return;
                }
            }
        }
    }

    /** @return array{has_conflict: bool, message: ?string, conflicting_event: ?Event} */
    public static function venueConflict(FormRequest $request, ?int $ignoreEventId = null): array
    {
        $event = $request->route('event');
        $venue = $request->has('venue') ? $request->input('venue') : ($event instanceof Event ? $event->venue : null);

        return app(EventVenueConflictValidator::class)->check(
            $venue, $request->input('start_datetime'), $request->input('end_datetime'), $ignoreEventId,
            $request->input('schedule_mode') === 'specific_days' ? (is_array($request->input('schedule_days')) ? $request->input('schedule_days') : []) : null,
        );
    }
}
