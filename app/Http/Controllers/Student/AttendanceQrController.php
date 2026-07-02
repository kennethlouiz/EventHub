<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Services\AttendanceQrService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AttendanceQrController extends Controller
{
    /**
     * Return a signed, time-windowed QR token for event check-in.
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

        $qr = $attendanceQr->generate($registration);

        return response()->json([
            ...$qr,
            'event_title' => $event->title,
            'student_name' => $student->name,
        ]);
    }
}
