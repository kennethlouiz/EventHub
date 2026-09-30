<?php

namespace App\Support;

use App\Models\CulturalEntry;
use App\Models\Event;
use App\Models\SportTeamMember;
use App\Models\Student;
use Illuminate\Validation\Validator;

class IntramuralsParticipation
{
    /**
     * SIKLAB general rule 4: two events for the seven colleges, three for Buhi.
     */
    public static function maxEventsForDepartment(?string $department): int
    {
        return strtoupper((string) $department) === 'BUHI' ? 3 : 2;
    }

    /**
     * Count sport events and cultural contests already assigned to a student.
     */
    public static function eventCount(Event $event, int $studentId, ?int $excludeCulturalEntryId = null): int
    {
        $sportEvents = SportTeamMember::query()
            ->where('student_id', $studentId)
            ->whereHas(
                'team.sportEvent',
                fn ($query) => $query->where('event_id', $event->id),
            )
            ->distinct()
            ->count('sport_team_id');

        $culturalEvents = CulturalEntry::query()
            ->whereHas(
                'culturalEvent',
                fn ($query) => $query->where('event_id', $event->id),
            )
            ->when(
                $excludeCulturalEntryId !== null,
                fn ($query) => $query->whereKeyNot($excludeCulturalEntryId),
            )
            ->whereHas(
                'students',
                fn ($query) => $query->whereKey($studentId),
            )
            ->distinct()
            ->count('cultural_event_id');

        return $sportEvents + $culturalEvents;
    }

    /**
     * @param  list<int>  $studentIds
     */
    public static function validate(
        Validator $validator,
        Event $event,
        array $studentIds,
        string $errorKey = 'student_ids',
        ?int $excludeCulturalEntryId = null,
    ): void {
        if ($event->competition_ruleset !== Event::RULESET_CSPC_INTRAMURALS_2025 || $studentIds === []) {
            return;
        }

        $departments = Student::query()->whereKey($studentIds)->pluck('department', 'id');

        foreach ($studentIds as $studentId) {
            $limit = self::maxEventsForDepartment($departments->get($studentId));
            $count = self::eventCount($event, (int) $studentId, $excludeCulturalEntryId);

            if ($count >= $limit) {
                $validator->errors()->add(
                    $errorKey,
                    "Student {$studentId} has reached the SIKLAB limit of {$limit} events.",
                );
            }
        }
    }
}
