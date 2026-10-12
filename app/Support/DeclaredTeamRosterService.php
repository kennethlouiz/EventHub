<?php

namespace App\Support;

use App\Models\CompetitionTeam;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportTeam;

class DeclaredTeamRosterService
{
    /**
     * Auto-add all declared teams to a team sport event if not yet added,
     * and ensure each team has at least min_players slots populated with TBD placeholders.
     */
    public static function provisionTeamsForSport(SportEvent $sportEvent): void
    {
        if ($sportEvent->format !== 'team') {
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

        $limits = CspcIntramuralsRules::getSportParticipantLimits($sportEvent->sport_type);
        $minPlayers = max(1, (int) ($limits['min_players'] ?? 5));

        foreach ($declaredTeams as $declaredTeam) {
            /** @var SportTeam $team */
            $team = $sportEvent->teams()->firstOrCreate(
                ['competition_team_id' => $declaredTeam->id],
                [
                    'name' => $declaredTeam->name,
                    'department' => $declaredTeam->department,
                    'logo_path' => null,
                    'seed' => null,
                ]
            );

            // Keep team name in sync with declared team
            if ($team->name !== $declaredTeam->name) {
                $team->update(['name' => $declaredTeam->name]);
            }

            // Ensure at least min_players slots exist (using TBD placeholders)
            static::ensureTbdRosterSlots($team, $minPlayers);
        }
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
                        ->orWhere('department', $department);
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
        $department = Departments::resolveCode($declaredTeam->department)
            ?? Departments::resolveCode($declaredTeam->code)
            ?? Departments::resolveCode($declaredTeam->name)
            ?? ($declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name));

        $entry = $culturalEvent->entries()
            ->where(function ($query) use ($declaredTeam, $department) {
                $query->where('competition_team_id', $declaredTeam->id)
                    ->orWhere('department', $department);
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
     * Auto-add all declared teams across all team sports and cultural events in the given event.
     */
    public static function provisionForEvent(Event $event): void
    {
        $teamSports = $event->sportEvents()->where('format', 'team')->get();
        foreach ($teamSports as $sportEvent) {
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

        $teamSports = $event->sportEvents()->where('format', 'team')->get();
        foreach ($teamSports as $sportEvent) {
            $limits = CspcIntramuralsRules::getSportParticipantLimits($sportEvent->sport_type);
            $minPlayers = max(1, (int) ($limits['min_players'] ?? 5));

            /** @var SportTeam $team */
            $team = $sportEvent->teams()->firstOrCreate(
                ['competition_team_id' => $declaredTeam->id],
                [
                    'name' => $declaredTeam->name,
                    'department' => $declaredTeam->department,
                    'logo_path' => null,
                    'seed' => null,
                ]
            );

            static::ensureTbdRosterSlots($team, $minPlayers);
        }

        $culturalEvents = $event->culturalEvents()->get();
        foreach ($culturalEvents as $culturalEvent) {
            static::provisionDeclaredTeamForCulturalEvent($culturalEvent, $declaredTeam);
        }
    }
}
