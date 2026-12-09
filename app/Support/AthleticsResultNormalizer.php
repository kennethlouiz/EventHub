<?php

namespace App\Support;

use App\Models\AthleticsResult;
use App\Models\SportEvent;
use App\Models\SportTeam;
use App\Models\SportTeamMember;
use Illuminate\Support\Collection;

/**
 * Validates one discipline's submitted results against the athletics entry rules
 * (Proposal Page 15) and fills in places from marks when the organizer only entered times or distances.
 */
class AthleticsResultNormalizer
{
    public const MAX_INDIVIDUAL_EVENTS_PER_ATHLETE = 3;

    public const MAX_RELAYS_PER_ATHLETE = 2;

    public const MAX_ATHLETES_PER_DEPARTMENT_PER_EVENT = 2;

    /**
     * Normalize marks to three decimals (seconds for track, metres for field events).
     * Missing places trigger a complete mark-based ranking of finishers, preserving
     * equal marks as shared competition ranks. Nonfinishers lose place/mark values.
     * Return field errors for the caller to merge; no results are persisted here.
     *
     * @param  list<array<string, mixed>>  $rows
     * @return array{
     *     rows: list<array{sport_team_id: int, sport_team_member_id: int|null, status: string, place: int|null, mark: float|null}>,
     *     errors: array<string, string>
     * }
     */
    public function normalize(SportEvent $sportEvent, string $discipline, array $rows): array
    {
        $isPlayoff = $discipline === CspcIntramuralsRules::ATHLETICS_PLAYOFF;
        $isRelay = ! $isPlayoff && CspcIntramuralsRules::isRelayDiscipline($discipline);

        /** @var Collection<int, SportTeam> $teams */
        $teams = $sportEvent->teams()->with('memberships.student')->get()->keyBy('id');
        $errors = [];
        $normalized = [];
        $seenAthletes = [];
        $seenRelayTeams = [];
        $departmentCounts = [];

        foreach (array_values($rows) as $index => $row) {
            $teamId = (int) ($row['sport_team_id'] ?? 0);
            $team = $teams->get($teamId);
            if ($team === null) {
                $errors["results.{$index}.sport_team_id"] = 'This entry does not belong to the sport event.';

                continue;
            }

            $status = (string) ($row['status'] ?? AthleticsResult::STATUS_FINISHED);
            $finished = $status === AthleticsResult::STATUS_FINISHED;
            $memberId = isset($row['sport_team_member_id']) ? (int) $row['sport_team_member_id'] : null;
            $athleteKey = null;

            if ($isRelay) {
                $memberId = null;
                if (isset($seenRelayTeams[$teamId])) {
                    $errors["results.{$index}.sport_team_id"] = 'A relay team can only be recorded once per relay.';
                }
                $seenRelayTeams[$teamId] = true;
            } elseif (! $isPlayoff) {
                $member = $memberId !== null ? $team->memberships->firstWhere('id', $memberId) : null;
                $athleteKey = $member !== null ? $this->athleteKey($team, $member) : null;

                if ($member === null) {
                    $errors["results.{$index}.sport_team_member_id"] = 'Choose the athlete who competed.';
                } elseif ($athleteKey === null) {
                    $errors["results.{$index}.sport_team_member_id"] = 'Assign an athlete name to this entry before recording a result.';
                } elseif (isset($seenAthletes[$athleteKey])) {
                    $errors["results.{$index}.sport_team_member_id"] = 'This athlete is already listed for this event.';
                } else {
                    $seenAthletes[$athleteKey] = $index;
                }

                $department = AthleticsStandingsCalculator::departmentKey($team);
                $departmentCounts[$department] = ($departmentCounts[$department] ?? 0) + 1;
                if ($departmentCounts[$department] > self::MAX_ATHLETES_PER_DEPARTMENT_PER_EVENT) {
                    $errors["results.{$index}.sport_team_id"] = 'A department may enter only '.self::MAX_ATHLETES_PER_DEPARTMENT_PER_EVENT.' athletes per individual event.';
                }
            }

            $normalized[$index] = [
                'sport_team_id' => $teamId,
                'sport_team_member_id' => $memberId,
                'athlete_key' => $athleteKey,
                'status' => $status,
                'place' => $finished && ! empty($row['place']) ? (int) $row['place'] : null,
                'mark' => $finished && isset($row['mark']) && $row['mark'] !== '' ? round((float) $row['mark'], 3) : null,
            ];
        }

        if (! $isPlayoff) {
            $errors += $this->entryCapErrors($sportEvent, $discipline, $isRelay, $teams, $normalized);
        }

        $errors += $this->resolvePlaces($discipline, $normalized);

        return [
            'rows' => array_values(array_map(function (array $row): array {
                unset($row['athlete_key']);

                return $row;
            }, $normalized)),
            'errors' => $errors,
        ];
    }

    /**
     * Enforce three individual disciplines and two relays within this SportEvent's saved results.
     * Identity uses student ID or normalized name plus department; relay participation
     * includes every named roster member. The discipline being replaced is excluded.
     *
     * @param  Collection<int, SportTeam>  $teams
     * @param  array<int, array<string, mixed>>  $normalized
     * @return array<string, string>
     */
    private function entryCapErrors(SportEvent $sportEvent, string $discipline, bool $isRelay, Collection $teams, array $normalized): array
    {
        $existing = $sportEvent->athleticsResults()
            ->where('discipline', '!=', $discipline)
            ->where('discipline', '!=', CspcIntramuralsRules::ATHLETICS_PLAYOFF)
            ->get();

        /** @var array<string, array<string, true>> $entered */
        $entered = [];
        foreach ($existing as $result) {
            $team = $teams->get($result->sport_team_id);
            if (
                $team === null
                || CspcIntramuralsRules::isRelayDiscipline($result->discipline) !== $isRelay
                || (! $isRelay && $result->sport_team_member_id === null)
            ) {
                continue;
            }

            foreach (array_keys($this->athleteKeysFor($team, $isRelay ? null : $result->sport_team_member_id)) as $key) {
                $entered[$key][$result->discipline] = true;
            }
        }

        $limit = $isRelay ? self::MAX_RELAYS_PER_ATHLETE : self::MAX_INDIVIDUAL_EVENTS_PER_ATHLETE;
        $noun = $isRelay ? 'relays' : 'individual events';
        $errors = [];

        foreach ($normalized as $index => $row) {
            $team = $teams->get($row['sport_team_id']);
            if ($team === null || (! $isRelay && $row['athlete_key'] === null)) {
                continue;
            }

            $candidates = $isRelay
                ? $this->athleteKeysFor($team, null)
                : $this->athleteKeysFor($team, $row['sport_team_member_id']);

            foreach ($candidates as $key => $name) {
                if (count($entered[$key] ?? []) >= $limit) {
                    $field = $isRelay ? 'sport_team_id' : 'sport_team_member_id';
                    $errors["results.{$index}.{$field}"] = "{$name} is already entered in {$limit} {$noun}.";
                    break;
                }
            }
        }

        return $errors;
    }

    /**
     * @return array<string, string> athlete key => display name
     */
    private function athleteKeysFor(SportTeam $team, ?int $memberId): array
    {
        $members = $memberId === null
            ? $team->memberships
            : $team->memberships->where('id', $memberId);

        $keys = [];
        foreach ($members as $member) {
            $key = $this->athleteKey($team, $member);
            if ($key !== null) {
                $keys[$key] = $this->athleteName($member);
            }
        }

        return $keys;
    }

    /**
     * Identity that survives the same athlete being rostered on several per-discipline entries.
     */
    private function athleteKey(SportTeam $team, SportTeamMember $member): ?string
    {
        if ($member->student_id !== null) {
            return 's'.$member->student_id;
        }

        $name = $this->athleteName($member);
        if ($name === '' || strtoupper($name) === 'TBD') {
            return null;
        }

        return 'n:'.AthleticsStandingsCalculator::departmentKey($team).':'.mb_strtolower($name);
    }

    private function athleteName(SportTeamMember $member): string
    {
        return trim((string) ($member->name ?: $member->student?->name));
    }

    /**
     * @param  array<int, array<string, mixed>>  $normalized
     * @return array<string, string>
     */
    private function resolvePlaces(string $discipline, array &$normalized): array
    {
        $finished = array_filter($normalized, fn (array $row): bool => $row['status'] === AthleticsResult::STATUS_FINISHED);
        $missingPlace = array_filter($finished, fn (array $row): bool => $row['place'] === null);

        if ($missingPlace === []) {
            return [];
        }

        if ($discipline === CspcIntramuralsRules::ATHLETICS_PLAYOFF) {
            return collect($missingPlace)
                ->mapWithKeys(fn (array $row, int $index): array => ["results.{$index}.place" => 'Enter the playoff place.'])
                ->all();
        }

        $errors = [];
        foreach ($finished as $index => $row) {
            if ($row['mark'] === null) {
                $errors["results.{$index}.place"] = 'Enter a place or a mark for every finisher.';
            }
        }
        if ($errors !== []) {
            return $errors;
        }

        $descending = (CspcIntramuralsRules::ATHLETICS_DISCIPLINES[$discipline] ?? 'time') === 'distance';
        $ordered = collect($finished)->sortBy(
            fn (array $row): float => $descending ? -$row['mark'] : $row['mark'],
        );

        $position = 0;
        $previousMark = null;
        $previousPlace = 0;
        foreach ($ordered as $index => $row) {
            $position++;
            $place = $previousMark !== null && $row['mark'] === $previousMark ? $previousPlace : $position;
            $normalized[$index]['place'] = $place;
            $previousMark = $row['mark'];
            $previousPlace = $place;
        }

        return [];
    }
}
