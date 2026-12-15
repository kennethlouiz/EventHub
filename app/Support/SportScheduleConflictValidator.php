<?php

namespace App\Support;

use App\Models\SportEvent;
use App\Models\SportMatch;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/**
 * Check match windows, venues, shared teams/students, and rest within one SportEvent.
 * Durations/rest values are minutes in the application timezone. Comparisons query
 * persisted noncancelled matches; other sport events and nonlinked named athletes
 * are outside this validator's conflict scope.
 */
class SportScheduleConflictValidator
{
    /**
     * Return deduplicated messages, allowing touching match endpoints when rest permits.
     * A null schedule has no conflicts. Specific-day events require the entire match
     * inside a selected window; continuous events are checked by date boundaries.
     *
     * @return list<string>
     */
    public function conflicts(
        SportEvent $sportEvent,
        ?int $homeTeamId,
        ?int $awayTeamId,
        CarbonInterface|string|null $scheduledAt,
        ?string $venue,
        ?int $ignoreMatchId = null,
        bool $enforceGamesStart = true,
    ): array {
        return array_values(array_unique($this->findConflicts(
            $sportEvent, $homeTeamId, $awayTeamId, $scheduledAt, $venue, $ignoreMatchId, $enforceGamesStart,
        )));
    }

    /**
     * @param  array<int, int>  $awayTeamChanges  Proposed away team IDs keyed by match ID.
     *                                            Only conflict keys newly introduced by the proposed swaps are returned;
     *                                            preexisting conflicts do not become blockers merely because a swap is checked.
     * @return list<string>
     */
    public function newConflictsAfterAwayTeamChanges(SportEvent $sportEvent, SportMatch $match, array $awayTeamChanges): array
    {
        $current = $this->findConflicts(
            $sportEvent, $match->home_team_id, $match->away_team_id, $match->scheduled_at, $match->venue, $match->id,
        );
        $proposed = $this->findConflicts(
            $sportEvent,
            $match->home_team_id,
            $awayTeamChanges[$match->id],
            $match->scheduled_at,
            $match->venue,
            $match->id,
            awayTeamChanges: $awayTeamChanges,
        );

        return array_values(array_unique(array_diff_key($proposed, $current)));
    }

    /**
     * @param  array<int, int>  $awayTeamChanges
     * @return array<string, string>
     */
    private function findConflicts(
        SportEvent $sportEvent,
        ?int $homeTeamId,
        ?int $awayTeamId,
        CarbonInterface|string|null $scheduledAt,
        ?string $venue,
        ?int $ignoreMatchId,
        bool $enforceGamesStart = true,
        array $awayTeamChanges = [],
    ): array {
        if ($scheduledAt === null) {
            return [];
        }

        $sportEvent->loadMissing('event');
        $timezone = config('app.timezone');
        $start = $scheduledAt instanceof CarbonInterface
            ? CarbonImmutable::instance($scheduledAt)->timezone($timezone)
            : CarbonImmutable::parse($scheduledAt, $timezone);
        $duration = max(1, (int) $sportEvent->match_duration_minutes);
        $end = $start->addMinutes($duration);
        $messages = [];
        if ($enforceGamesStart && $sportEvent->event->games_start_date !== null
            && $start->lessThan($sportEvent->event->effectiveGamesStartDate())) {
            $messages['games_start'] = 'The match must be scheduled on or after the games start date.';
        }

        if (
            $start->toDateString() < $sportEvent->event->start_datetime->timezone($timezone)->toDateString()
            || $start->toDateString() > $sportEvent->event->end_datetime->timezone($timezone)->toDateString()
        ) {
            $messages['event_dates'] = 'The match must be scheduled on one of the event dates.';
        }

        if ($sportEvent->event->schedule_mode === 'specific_days' && ! $sportEvent->event->containsScheduleWindow($start, $end)) {
            $messages['event_window'] = 'The full match must fit within a selected event day and time.';
        }

        if ($sportEvent->schedule_start_time && $sportEvent->schedule_end_time) {
            $windowStart = CarbonImmutable::parse(
                $start->toDateString().' '.$sportEvent->schedule_start_time,
                $timezone,
            );
            $windowEnd = CarbonImmutable::parse(
                $start->toDateString().' '.$sportEvent->schedule_end_time,
                $timezone,
            );

            if ($start->lessThan($windowStart) || $end->greaterThan($windowEnd)) {
                $messages['daily_window'] = 'The match falls outside the configured daily schedule window.';
            }
        }

        $candidateTeamIds = collect([$homeTeamId, $awayTeamId])->filter()->values();
        $candidateStudentIds = $sportEvent->teams()
            ->whereIn('id', $candidateTeamIds)
            ->with('students:id')
            ->get()
            ->flatMap->students
            ->pluck('id')
            ->unique();
        $minimumRest = max(0, (int) $sportEvent->minimum_rest_minutes);

        $existingMatches = $sportEvent->matches()
            ->when($ignoreMatchId, fn ($query) => $query->where('id', '!=', $ignoreMatchId))
            ->whereNotNull('scheduled_at')
            ->where('status', '!=', SportMatch::STATUS_CANCELLED)
            ->with(['homeTeam.students:id', 'awayTeam.students:id'])
            ->get();

        $replacementTeams = $awayTeamChanges === [] ? collect() : $sportEvent->teams()
            ->whereKey(array_values($awayTeamChanges))
            ->with('students:id')
            ->get()
            ->keyBy('id');

        foreach ($existingMatches as $existingMatch) {
            $existingStart = CarbonImmutable::instance($existingMatch->scheduled_at)->timezone($timezone);
            $existingEnd = $existingStart->addMinutes($duration);
            $overlaps = $start->lessThan($existingEnd) && $end->greaterThan($existingStart);
            $sameVenue = $venue !== null
                && $existingMatch->venue !== null
                && mb_strtolower(trim($venue)) === mb_strtolower(trim($existingMatch->venue));

            if ($overlaps && $sameVenue) {
                $messages["venue:{$existingMatch->id}"] = 'The selected venue already has another match at that time.';
            }

            $existingAwayTeam = isset($awayTeamChanges[$existingMatch->id])
                ? $replacementTeams->get($awayTeamChanges[$existingMatch->id])
                : $existingMatch->awayTeam;
            $existingTeamIds = collect([
                $existingMatch->home_team_id,
                $awayTeamChanges[$existingMatch->id] ?? $existingMatch->away_team_id,
            ])->filter();
            $existingStudentIds = collect([
                ...($existingMatch->homeTeam?->students->modelKeys() ?? []),
                ...($existingAwayTeam?->students->modelKeys() ?? []),
            ])->unique();
            $sharesParticipant = $candidateTeamIds->intersect($existingTeamIds)->isNotEmpty()
                || $candidateStudentIds->intersect($existingStudentIds)->isNotEmpty();

            if (! $sharesParticipant) {
                continue;
            }

            if ($overlaps) {
                $messages["participant:{$existingMatch->id}"] = 'A team or student participant already has another match at that time.';

                continue;
            }

            $restMinutes = $start->greaterThanOrEqualTo($existingEnd)
                ? $existingEnd->diffInMinutes($start)
                : $end->diffInMinutes($existingStart);

            if ($restMinutes < $minimumRest) {
                $messages["rest:{$existingMatch->id}"] = "A team or student participant needs at least {$minimumRest} minutes of rest.";
            }
        }

        return $messages;
    }
}
