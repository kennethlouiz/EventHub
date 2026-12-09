<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreAttendanceScanRequest;
use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use App\Services\AttendanceQrService;
use App\Services\ParticipationCertificateService;
use App\Support\CourseCatalog;
use App\Support\EventCollaboration;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class AttendanceScanController extends Controller
{
    /**
     * Record attendance from a scanned QR token.
     *
     * Policy and effective attendance duties authorize the scanner. Signed IDs
     * are then checked against the selected event, available open session, and
     * registered/waitlisted student. Expected rejections return JSON codes with
     * HTTP 422; existing check-ins return 200 and new records return 201.
     * Both successful paths retry certificate eligibility for that student.
     */
    public function store(
        StoreAttendanceScanRequest $request,
        AttendanceQrService $attendanceQr,
        ParticipationCertificateService $certificates,
    ): JsonResponse {
        $context = app(OrganizationContext::class);
        $organization = $context->organization();
        $actor = $context->actor();

        $event = Event::query()->findOrFail($request->validated('event_id'));

        Gate::forUser($organization)->authorize('update', $event);
        EventCollaboration::authorize($event, OfficerDuties::ATTENDANCE);

        abort_unless($event->attendance_required, 403, 'Attendance is not required for this event.');

        $event->abortIfConcluded();

        $payload = $attendanceQr->validate($request->validated('token'));

        if ($payload === null) {
            return response()->json([
                'ok' => false,
                'code' => 'invalid_token',
                'message' => 'QR code is invalid or expired. Ask the student to refresh.',
            ], 422);
        }

        if ((int) ($payload['event_id'] ?? 0) !== $event->id) {
            return response()->json([
                'ok' => false,
                'code' => 'wrong_event',
                'message' => 'This QR code belongs to a different event.',
            ], 422);
        }

        $sessionId = (int) ($payload['attendance_session_id'] ?? 0);
        $session = AttendanceSession::query()
            ->where('event_id', $event->id)
            ->whereKey($sessionId)
            ->first();

        if ($session === null || ! $session->isOpen()) {
            return response()->json([
                'ok' => false,
                'code' => 'session_closed',
                'message' => 'There is no open attendance session for this QR code.',
            ], 422);
        }

        $session->setRelation('event', $event);
        if (($error = $session->availabilityError()) !== null) {
            return response()->json([
                'ok' => false,
                ...$error,
            ], 422);
        }

        $studentId = (int) ($payload['student_id'] ?? 0);
        $registrationId = (int) ($payload['registration_id'] ?? 0);

        $registration = EventRegistration::query()
            ->whereKey($registrationId)
            ->where('event_id', $event->id)
            ->where('student_id', $studentId)
            ->whereIn('status', ['registered', 'waitlisted'])
            ->first();

        if ($registration === null) {
            return response()->json([
                'ok' => false,
                'code' => 'not_registered',
                'message' => 'Student is not registered for this event.',
            ], 422);
        }

        /** @var Student|null $student */
        $student = Student::query()->find($studentId);

        if ($student === null) {
            return response()->json([
                'ok' => false,
                'code' => 'student_missing',
                'message' => 'Student record was not found.',
            ], 422);
        }

        $existing = Attendance::query()
            ->where('attendance_session_id', $session->id)
            ->where('student_id', $student->id)
            ->first();

        if ($existing !== null) {
            $certificates->issueIfEligibleAfterCommit($event, $student->id);
            $existing->load('checkedInBy');

            return response()->json([
                'ok' => true,
                'already_checked_in' => true,
                'code' => 'already_checked_in',
                'message' => "{$student->name} is already checked in for {$session->name}.",
                'attendance' => $this->attendancePayload($existing, $session, $student),
            ]);
        }

        $checkedInAt = now();
        $attendanceStatus = $session->determineAttendanceStatus($checkedInAt);

        $attendance = Attendance::query()->create([
            'event_id' => $event->id,
            'attendance_session_id' => $session->id,
            'student_id' => $student->id,
            'checked_in_at' => $checkedInAt,
            'status' => $attendanceStatus,
            'method' => 'qr_code',
            'checked_in_by_type' => $actor->getMorphClass(),
            'checked_in_by_id' => $actor->id,
        ]);
        $attendance->setRelation('checkedInBy', $actor);
        $certificates->issueIfEligibleAfterCommit($event, $student->id);

        $statusSuffix = $attendance->isLate() ? ' (Check-in, Late)' : '';

        return response()->json([
            'ok' => true,
            'already_checked_in' => false,
            'code' => 'checked_in',
            'message' => "{$student->name} checked in{$statusSuffix} for {$session->name}.",
            'attendance' => $this->attendancePayload($attendance, $session, $student),
        ], 201);
    }

    /**
     * @return array{
     *     id: int,
     *     checked_in_at: string|null,
     *     status: string,
     *     status_label: string,
     *     session: array{id: int, name: string},
     *     student: array{
     *         id: int,
     *         name: string,
     *         student_number: string|null,
     *         department: string|null,
     *         course: string|null,
     *         course_code: string|null,
     *         course_name: string|null,
     *         year_level: string|null,
     *         section: string|null
     *     },
     *     scanned_by: string|null
     * }
     */
    private function attendancePayload(Attendance $attendance, AttendanceSession $session, Student $student): array
    {
        $course = CourseCatalog::resolve($student->course);

        return [
            'id' => $attendance->id,
            'checked_in_at' => optional($attendance->checked_in_at)->toIso8601String(),
            'status' => $attendance->status ?? Attendance::STATUS_CHECKED_IN,
            'status_label' => $attendance->statusLabel(),
            'session' => [
                'id' => $session->id,
                'name' => $session->name,
            ],
            'student' => [
                'id' => $student->id,
                'name' => $student->name,
                'student_number' => $student->student_number,
                'department' => $student->department,
                'course' => $student->course,
                'course_code' => $course['code'] ?? null,
                'course_name' => $course['name'] ?? null,
                'year_level' => $student->year_level,
                'section' => $student->section,
            ],
            'scanned_by' => $attendance->checkedInBy?->name,
        ];
    }
}
