<?php

namespace App\Support;

use App\Models\Event;
use App\Models\SportMatch;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/** Validate a sports games-start date against event days and pending competition schedules. */
class CompetitionGamesSchedule
{
    /**
     * Run after base field validation. The date must be a selected event day and
     * cannot move past scheduled matches or unfinished sports Swiss rounds. Completed
     * Swiss rounds retain their history. Only validator errors are changed here.
     */
    public static function validate(FormRequest $request, Validator $validator): void
    {
        if ($validator->errors()->isNotEmpty()) {
            return;
        }

        $event = $request->route('event');
        $event = $event instanceof Event ? $event : null;
        $category = $request->input('category', $event?->category);
        $kind = $request->input('competition_kind', $event?->competition_kind);
        $date = $request->exists('games_start_date')
            ? $request->input('games_start_date')
            : $event?->games_start_date?->format('Y-m-d');

        if (! EventCompetitionSections::includesSports($category, $kind)) {
            if ($request->filled('games_start_date')) {
                $validator->errors()->add('games_start_date', 'A games start date is only available for competitions containing sports.');
            }

            return;
        }
        if ($date === null) {
            return;
        }

        $candidate = new Event([
            'start_datetime' => $request->input('start_datetime', $event?->start_datetime),
            'end_datetime' => $request->input('end_datetime', $event?->end_datetime),
            'schedule_mode' => $request->input('schedule_mode', $event?->schedule_mode ?? 'continuous'),
            'schedule_days' => $request->input('schedule_days', $event?->scheduleDaysPayload() ?? []),
        ]);
        if (! $candidate->occursOn($date)) {
            $validator->errors()->add('games_start_date', 'Choose a games start date within the event dates and on a selected event day.');

            return;
        }
        if ($event === null || $date === $event->games_start_date?->format('Y-m-d')) {
            return;
        }

        if ($event->sportEvents()->whereHas('matches', fn (Builder $query): Builder => $query
            ->where('status', SportMatch::STATUS_SCHEDULED)
            ->where('scheduled_at', '<', CarbonImmutable::parse($date, config('app.timezone'))))->exists()) {
            $validator->errors()->add('games_start_date', 'Adjust pending match schedules before moving the games start date past them.');

            return;
        }

        foreach ($event->sportEvents()->whereHas('swissTournament')->with('swissTournament.rounds')->get() as $sport) {
            $tournament = $sport->swissTournament;
            $completed = $tournament->rounds->where('status', 'completed')->pluck('number')->all();
            foreach ($tournament->configuration['round_schedule'] ?? [] as $round) {
                if (! empty($round['scheduled_at']) && ! in_array((int) $round['number'], $completed, true)
                    && CarbonImmutable::parse($round['scheduled_at'])->timezone(config('app.timezone'))->format('Y-m-d') < $date) {
                    $validator->errors()->add('games_start_date', 'Adjust unfinished sports Swiss round schedules before moving the games start date past them.');

                    return;
                }
            }
        }
    }
}
