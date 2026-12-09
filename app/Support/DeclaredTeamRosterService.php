<?php

namespace App\Support;

use App\Models\CompetitionTeam;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportTeam;
use App\Models\SportTeamMember;

/**
 * Provision declared event teams into sport rosters and cultural placeholder entries.
 * Swiss categories bypass this flow because their roster consists of registered
 * individual players. These methods write models incrementally; callers own any
 * encompassing transaction and permission checks.
 */
class DeclaredTeamRosterService
{
    /**
     * Add missing declared-team entries and fill minimum roster positions with TBD.
     * Subpoint sports receive one entry per division, with four relay slots or one
     * individual slot. Racket team ties and chess use fixed lineup roles. Existing
     * named members are retained; placeholder counts do not prove competitive eligibility.
     */
    public static function provisionTeamsForSport(SportEvent $sportEvent): void
    {
        if ($sportEvent->isSwiss()) {
            return;
        }
        $event = $sportEvent->event ?? Event::find($sportEvent->event_id);
        if (! $event) {
            return;
        }

        $declaredTeams = $event->competitionTeams()->orderBy('id')->get();
        if ($declaredTeams->isEmpty()) {
            return;
        }

        $isSubpointSport = $event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025
            && CspcIntramuralsRules::isSubpointSport($sportEvent->sport_type);

        if ($isSubpointSport) {
            $divisions = CspcIntramuralsRules::divisionsForSport($sportEvent->sport_type);
            foreach ($divisions as $division) {
                foreach ($declaredTeams as $declaredTeam) {
                    $department = $declaredTeam->department ?: ($declaredTeam->code ?: null);
                    $existingInDivision = $sportEvent->teams()
                        ->where('competition_team_id', $declaredTeam->id)
                        ->get()
                        ->first(fn (SportTeam $t): bool => str_ends_with(trim($t->name), "({$division})"));

                    $isRelay = str_contains(strtolower($division), 'relay');
                    $slots = $isRelay ? 4 : 1;

                    if ($existingInDivision) {
                        if ($existingInDivision->department === null && $department !== null) {
                            $existingInDivision->update(['department' => $department]);
                        }
                        static::ensureTbdRosterSlots($existingInDivision, $slots);

                        continue;
                    }

                    $team = $sportEvent->teams()->create([
                        'competition_team_id' => $declaredTeam->id,
                        'name' => "{$declaredTeam->name} ({$division})",
                        'department' => $department,
                        'logo_path' => null,
                        'seed' => null,
                    ]);

                    static::ensureTbdRosterSlots($team, $slots);
                }
            }

            return;
        }

        $limits = CspcIntramuralsRules::getSportParticipantLimits($sportEvent->sport_type);
        $minPlayers = $sportEvent->format === 'individual'
            ? 1
            : max(1, (int) ($limits['min_players'] ?? 5));

        foreach ($declaredTeams as $declaredTeam) {
            $department = $declaredTeam->department ?: ($declaredTeam->code ?: null);
            /** @var SportTeam $team */
            $team = $sportEvent->teams()->firstOrCreate(
                ['competition_team_id' => $declaredTeam->id],
                [
                    'name' => $declaredTeam->name,
                    'department' => $department,
                    'logo_path' => null,
                    'seed' => null,
                ]
            );

            $updates = [];
            if ($sportEvent->format === 'team' && $team->name !== $declaredTeam->name) {
                $updates['name'] = $declaredTeam->name;
            }
            if ($team->department === null && $department !== null) {
                $updates['department'] = $department;
            }
            if (! empty($updates)) {
                $team->update($updates);
            }

            if (CspcIntramuralsRules::isSdsTeamTie($sportEvent->sport_type)) {
                static::assignBadmintonLineup($team);

                continue;
            }

            if (CspcIntramuralsRules::isChessTeamEvent($sportEvent->sport_type, $sportEvent->format)) {
                static::assignChessBoardLineup($team);

                continue;
            }

            // Ensure at least min_players slots exist (using TBD placeholders)
            static::ensureTbdRosterSlots($team, $minPlayers);
        }
    }

    /**
     * Give a badminton department its Singles A, Singles B, and Doubles slots.
     * Prior roles are preserved when supplied through $previous; remaining members
     * receive roles in roster order, followed by missing TBD positions. Doubles has
     * two positions, each singles role one; excess members remain without a role.
     *
     * @param  iterable<int, SportTeamMember>|null  $previous
     */
    public static function assignBadmintonLineup(SportTeam $team, ?iterable $previous = null): void
    {
        $roleByStudent = [];
        $roleByName = [];

        foreach ($previous ?? [] as $member) {
            $role = $member->lineup_role ?? null;
            if (! is_string($role) || $role === '') {
                continue;
            }

            if ($member->student_id !== null) {
                $roleByStudent[(int) $member->student_id] = $role;
            } elseif (is_string($member->name) && strtoupper($member->name) !== 'TBD') {
                $roleByName[$member->name] = $role;
            }
        }

        /** @var array<string, int> $claimed */
        $claimed = [];
        $members = $team->memberships()->orderBy('id')->get();

        foreach ($members as $member) {
            $role = null;
            if ($member->student_id !== null && isset($roleByStudent[(int) $member->student_id])) {
                $role = $roleByStudent[(int) $member->student_id];
            } elseif (is_string($member->name) && isset($roleByName[$member->name])) {
                $role = $roleByName[$member->name];
            }

            if ($role !== null && static::badmintonRoleAvailable($role, $claimed)) {
                $member->update(['lineup_role' => $role]);
                $claimed[$role] = ($claimed[$role] ?? 0) + 1;

                continue;
            }

            $member->update(['lineup_role' => null]);
        }

        foreach ($team->memberships()->orderBy('id')->get() as $member) {
            if ($member->lineup_role !== null) {
                continue;
            }

            $role = static::nextBadmintonRole($claimed);
            if ($role === null) {
                break;
            }

            $member->update(['lineup_role' => $role]);
            $claimed[$role] = ($claimed[$role] ?? 0) + 1;
        }

        while (($role = static::nextBadmintonRole($claimed)) !== null) {
            $team->memberships()->create([
                'student_id' => null,
                'name' => 'TBD',
                'lineup_role' => $role,
            ]);
            $claimed[$role] = ($claimed[$role] ?? 0) + 1;
        }
    }

    /**
     * @param  array<string, int>  $claimed
     */
    private static function badmintonRoleAvailable(string $role, array $claimed): bool
    {
        $limit = $role === 'doubles' ? 2 : 1;

        return ($claimed[$role] ?? 0) < $limit
            && in_array($role, ['singles_a', 'singles_b', 'doubles'], true);
    }

    /**
     * @param  array<string, int>  $claimed
     */
    private static function nextBadmintonRole(array $claimed): ?string
    {
        if (($claimed['singles_a'] ?? 0) < 1) {
            return 'singles_a';
        }

        if (($claimed['singles_b'] ?? 0) < 1) {
            return 'singles_b';
        }

        if (($claimed['doubles'] ?? 0) < 2) {
            return 'doubles';
        }

        return null;
    }

    /**
     * Give a 4-board chess team its fixed Board 1–4 slots.
     * Explicit valid board roles on current members are honoured first, followed by
     * roles held previously by the same student/named player, then roster order.
     *
     * @param  iterable<int, SportTeamMember>|null  $previous
     */
    public static function assignChessBoardLineup(SportTeam $team, ?iterable $previous = null): void
    {
        $validRoles = ['board_1', 'board_2', 'board_3', 'board_4'];
        $roleByStudent = [];
        $roleByName = [];

        foreach ($previous ?? [] as $member) {
            $role = $member->lineup_role ?? null;
            if (! is_string($role) || ! in_array($role, $validRoles, true)) {
                continue;
            }

            if ($member->student_id !== null) {
                $roleByStudent[(int) $member->student_id] = $role;
            } elseif (is_string($member->name) && strtoupper($member->name) !== 'TBD') {
                $roleByName[$member->name] = $role;
            }
        }

        /** @var array<string, int> $claimed */
        $claimed = [];
        $members = $team->memberships()->orderBy('id')->get();

        foreach ($members as $member) {
            $explicit = is_string($member->lineup_role) && in_array($member->lineup_role, $validRoles, true)
                ? $member->lineup_role
                : null;
            $role = $explicit;

            if ($role === null) {
                if ($member->student_id !== null && isset($roleByStudent[(int) $member->student_id])) {
                    $role = $roleByStudent[(int) $member->student_id];
                } elseif (is_string($member->name) && isset($roleByName[$member->name])) {
                    $role = $roleByName[$member->name];
                }
            }

            if ($role !== null && ($claimed[$role] ?? 0) < 1) {
                if ($member->lineup_role !== $role) {
                    $member->update(['lineup_role' => $role]);
                }
                $claimed[$role] = 1;

                continue;
            }

            if ($member->lineup_role !== null) {
                $member->update(['lineup_role' => null]);
            }
        }

        foreach ($team->memberships()->orderBy('id')->get() as $member) {
            if ($member->lineup_role !== null) {
                continue;
            }

            $role = static::nextChessBoardRole($claimed);
            if ($role === null) {
                break;
            }

            $member->update(['lineup_role' => $role]);
            $claimed[$role] = 1;
        }

        while (($role = static::nextChessBoardRole($claimed)) !== null) {
            $team->memberships()->create([
                'student_id' => null,
                'name' => 'TBD',
                'lineup_role' => $role,
            ]);
            $claimed[$role] = 1;
        }
    }

    /**
     * @param  array<string, int>  $claimed
     */
    private static function nextChessBoardRole(array $claimed): ?string
    {
        foreach (['board_1', 'board_2', 'board_3', 'board_4'] as $role) {
            if (($claimed[$role] ?? 0) < 1) {
                return $role;
            }
        }

        return null;
    }

    /**
     * Ensure the team has at least $minPlayers slots, filling missing slots with TBD.
     */
    public static function ensureTbdRosterSlots(SportTeam $team, ?int $minPlayers = null): void
    {
        if (! $minPlayers) {
            $sportEvent = $team->sportEvent ?? SportEvent::find($team->sport_event_id);
            $limits = $sportEvent
                ? CspcIntramuralsRules::getSportParticipantLimits($sportEvent->sport_type)
                : ['min_players' => 5];
            $minPlayers = max(1, (int) ($limits['min_players'] ?? 5));
        }

        $currentCount = $team->memberships()->count();
        if ($currentCount < $minPlayers) {
            $needed = $minPlayers - $currentCount;
            for ($i = 0; $i < $needed; $i++) {
                $team->memberships()->create([
                    'student_id' => null,
                    'name' => 'TBD',
                ]);
            }
        }
    }

    /**
     * Auto-add all declared teams to a cultural competition event if not yet added,
     * populating an entry for each declared department with contestant_name 'TBD'.
     */
    public static function provisionEntriesForCulturalEvent(CulturalEvent $culturalEvent): void
    {
        if ($culturalEvent->isSwiss()) {
            return;
        }

        $event = $culturalEvent->event ?? Event::find($culturalEvent->event_id);
        if (! $event) {
            return;
        }

        $declaredTeams = $event->competitionTeams()->orderBy('id')->get();
        if ($declaredTeams->isEmpty()) {
            return;
        }

        $order = 1;
        foreach ($declaredTeams as $declaredTeam) {
            $department = Departments::resolveCode($declaredTeam->department)
                ?? Departments::resolveCode($declaredTeam->code)
                ?? Departments::resolveCode($declaredTeam->name)
                ?? ($declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name));

            $entry = $culturalEvent->entries()
                ->where(function ($query) use ($declaredTeam, $department) {
                    $query->where('competition_team_id', $declaredTeam->id)
                        ->orWhereIn('department', Departments::storedValues($department));
                })
                ->first();

            if (! $entry) {
                $culturalEvent->entries()->create([
                    'competition_team_id' => $declaredTeam->id,
                    'department' => $department,
                    'contestant_name' => 'TBD',
                    'entry_number' => $order,
                    'materials_submitted' => false,
                    'deductions' => 0,
                ]);
            } else {
                $updates = [];
                if ($entry->competition_team_id !== $declaredTeam->id) {
                    $updates['competition_team_id'] = $declaredTeam->id;
                }
                if (! $entry->contestant_name) {
                    $updates['contestant_name'] = 'TBD';
                }
                if ($entry->entry_number === null) {
                    $updates['entry_number'] = $order;
                }
                if (! empty($updates)) {
                    $entry->update($updates);
                }
            }

            $order++;
        }
    }

    /**
     * Auto-add a single declared team to a cultural competition event as a TBD entry.
     */
    public static function provisionDeclaredTeamForCulturalEvent(CulturalEvent $culturalEvent, CompetitionTeam $declaredTeam): void
    {
        if ($culturalEvent->isSwiss()) {
            return;
        }

        $department = Departments::resolveCode($declaredTeam->department)
            ?? Departments::resolveCode($declaredTeam->code)
            ?? Departments::resolveCode($declaredTeam->name)
            ?? ($declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name));

        $entry = $culturalEvent->entries()
            ->where(function ($query) use ($declaredTeam, $department) {
                $query->where('competition_team_id', $declaredTeam->id)
                    ->orWhereIn('department', Departments::storedValues($department));
            })
            ->first();

        if (! $entry) {
            $maxOrder = (int) $culturalEvent->entries()->max('entry_number');
            $culturalEvent->entries()->create([
                'competition_team_id' => $declaredTeam->id,
                'department' => $department,
                'contestant_name' => 'TBD',
                'entry_number' => $maxOrder + 1,
                'materials_submitted' => false,
                'deductions' => 0,
            ]);
        } else {
            $updates = [];
            if ($entry->competition_team_id !== $declaredTeam->id) {
                $updates['competition_team_id'] = $declaredTeam->id;
            }
            if (! $entry->contestant_name) {
                $updates['contestant_name'] = 'TBD';
            }
            if (! empty($updates)) {
                $entry->update($updates);
            }
        }
    }

    /**
     * Provision declared teams across every sport and cultural category in the parent event.
     */
    public static function provisionForEvent(Event $event): void
    {
        $applicableSports = $event->sportEvents()->get();
        foreach ($applicableSports as $sportEvent) {
            static::provisionTeamsForSport($sportEvent);
        }

        $culturalEvents = $event->culturalEvents()->get();
        foreach ($culturalEvents as $culturalEvent) {
            static::provisionEntriesForCulturalEvent($culturalEvent);
        }
    }

    /**
     * Provision a single declared team across all team sports and cultural events in its event.
     */
    public static function provisionDeclaredTeam(CompetitionTeam $declaredTeam): void
    {
        $event = $declaredTeam->event ?? Event::find($declaredTeam->event_id);
        if (! $event) {
            return;
        }

        $applicableSports = $event->sportEvents()->get();
        foreach ($applicableSports as $sportEvent) {
            static::provisionTeamsForSport($sportEvent);
        }

        $culturalEvents = $event->culturalEvents()->get();
        foreach ($culturalEvents as $culturalEvent) {
            static::provisionDeclaredTeamForCulturalEvent($culturalEvent, $declaredTeam);
        }
    }
}
