<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\SportTeamMember;
use App\Support\OrganizationContext;

/**
 * Reconcile competition roster membership with system-generated attendance.
 *
 * Uses a closed system session rather than the manual QR session lifecycle.
 * Callers own roster authorization and surrounding transactions.
 */
class CompetitionRosterAttendanceService
{
    public function __construct(private ParticipationCertificateService $certificates) {}

    /**
     * Idempotently mark supplied students while attendance is enabled and event active.
     *
     * Creates a shared system session if needed, stamps the actual workspace actor,
     * and schedules certificate eligibility checks after commit.
     *
     * @param  list<int>  $studentIds
     */
    public function markPresent(Event $event, array $studentIds): void
    {
        $studentIds = array_values(array_unique(array_filter($studentIds)));

        if (! $event->attendance_required || $studentIds === [] || $event->hasConcluded()) {
            return;
        }

        $session = $event->attendanceSessions()->firstOrCreate(
            ['is_system' => true],
            [
                'name' => AttendanceSession::SYSTEM_COMPETITION_ROSTER,
                'status' => AttendanceSession::STATUS_CLOSED,
                'closed_at' => now(),
                'sort_order' => 0,
            ],
        );
        $actor = app(OrganizationContext::class)->actor();

        foreach ($studentIds as $studentId) {
            Attendance::query()->firstOrCreate(
                [
                    'attendance_session_id' => $session->id,
                    'student_id' => $studentId,
                ],
                [
                    'event_id' => $event->id,
                    'checked_in_at' => now(),
                    'method' => 'competition_roster',
                    'checked_in_by_type' => $actor->getMorphClass(),
                    'checked_in_by_id' => $actor->id,
                ],
            );

            $this->certificates->issueIfEligibleAfterCommit($event, $studentId);
        }
    }

    /**
     * Remove synthetic attendance only when no sports roster or manual attendance remains.
     *
     * Concluded events retain history. The roster lookup here is SportTeamMember;
     * this method does not establish a generic cross-category participation query.
     *
     * @param  list<int>  $studentIds
     */
    public function revokeIfNoLongerRostered(Event $event, array $studentIds): void
    {
        $studentIds = array_values(array_unique(array_filter($studentIds)));

        if ($studentIds === [] || $event->hasConcluded()) {
            return;
        }

        $stillRostered = SportTeamMember::query()
            ->whereIn('student_id', $studentIds)
            ->whereHas(
                'team.sportEvent',
                fn ($query) => $query->where('event_id', $event->id),
            )
            ->pluck('student_id')
            ->unique()
            ->all();

        $removableIds = array_values(array_diff($studentIds, $stillRostered));

        if ($removableIds === []) {
            return;
        }

        Attendance::query()
            ->where('event_id', $event->id)
            ->whereIn('student_id', $removableIds)
            ->where('method', 'competition_roster')
            ->whereDoesntHave('student.attendances', function ($query) use ($event): void {
                $query->where('event_id', $event->id)
                    ->where('method', '!=', 'competition_roster');
            })
            ->delete();
    }
}
