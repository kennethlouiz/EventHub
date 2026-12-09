<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\AttendanceSessionResource;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Services\AttendanceQrService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AttendanceQrController extends Controller
{
    /**
     * Return a signed, time-windowed QR token for the open attendance session.
     *
     * Requires registration and enabled, available attendance before signing.
     * Expected unavailable/already-checked-in states return HTTP 403 with a code
     * and session summaries so the client can stop refreshing or explain timing.
     */
    public function show(Request $request, Event $event, AttendanceQrService $attendanceQr): JsonResponse
    {
        $student = $request->user('student');

        if (! $event->attendance_required) {
            abort(403, 'Attendance QR is not enabled for this event.');
        }

        if ($event->end_datetime !== null && $event->end_datetime->isPast()) {
            abort(403, 'This event has ended.');
        }

        /** @var EventRegistration|null $registration */
        $registration = $event->registrations()
            ->where('student_id', $student->id)
            ->whereIn('status', ['registered', 'waitlisted'])
            ->first();

        if ($registration === null) {
            abort(403, 'You are not registered for this event.');
        }

        /** @var AttendanceSession|null $session */
        $session = $event->openAttendanceSession()->first();

        if ($session === null) {
            return response()->json([
                'ok' => false,
                'code' => 'no_open_session',
                'message' => 'No attendance session is open right now.',
                'sessions' => $this->sessionSummaries($event, $student->id),
            ], 403);
        }

        if (($error = $session->availabilityError()) !== null) {
            return response()->json([
                'ok' => false,
                ...$error,
                'session' => (new AttendanceSessionResource($session))->resolve(),
                'sessions' => $this->sessionSummaries($event, $student->id),
            ], 403);
        }

        $alreadyCheckedIn = $session->attendances()
            ->where('student_id', $student->id)
            ->exists();

        if ($alreadyCheckedIn) {
            return response()->json([
                'ok' => false,
                'code' => 'already_checked_in',
                'message' => "You are already checked in for {$session->name}.",
                'session' => (new AttendanceSessionResource($session))->resolve(),
                'sessions' => $this->sessionSummaries($event, $student->id),
            ], 403);
        }

        $qr = $attendanceQr->generate($registration, $session);

        return response()->json([
            'ok' => true,
            ...$qr,
            'event_title' => $event->title,
            'student_name' => $student->name,
            'session' => (new AttendanceSessionResource($session))->resolve(),
            'sessions' => $this->sessionSummaries($event, $student->id),
        ]);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function sessionSummaries(Event $event, int $studentId): array
    {
        $sessions = $event->attendanceSessions()
            ->where('is_system', false)
            ->withExists(['attendances as has_checked_in' => fn ($query) => $query->where('student_id', $studentId)])
            ->withAggregate(['attendances as student_attendance_status' => fn ($query) => $query->where('student_id', $studentId)], 'status')
            ->get();

        return $sessions->map(function (AttendanceSession $session) {
            $session->has_checked_in = (bool) $session->has_checked_in;

            return (new AttendanceSessionResource($session))->resolve();
        })->values()->all();
    }
}
