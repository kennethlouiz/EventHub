<?php

namespace App\Http\Controllers;

use App\Http\Requests\StressTestRequest;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use App\Services\AttendanceQrService;
use App\Support\StressTestIsolation;
use App\Support\StressTestReport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;

class StressTestController extends Controller
{
    public function status(): JsonResponse
    {
        $event = Event::query()->where('title', StressTestIsolation::EVENT_TITLE)
            ->whereHas('organization', fn ($query) => $query->where('email', 'testorg@eventhub.test'))->firstOrFail();

        return response()->json([
            'protocol' => 'eventhub-stress-v1',
            'event_id' => $event->id,
            'run_id' => config('volttest.isolated.run_id'),
        ]);
    }

    public function prepare(StressTestRequest $request, Event $event, string $workflow, AttendanceQrService $qr): JsonResponse
    {
        StressTestIsolation::ensureEvent($event);

        if ($workflow === 'registration') {
            $student = $this->student($request, 201, 400);
            $event->registrations()->where('student_id', $student->id)->delete();

            return response()->json(['capacity_event_id' => StressTestIsolation::capacityEvent($event)->id]);
        }

        if ($workflow === 'attendance') {
            $this->organization($request, $event);
            $email = (string) $request->validated('email');
            abort_unless(StressTestIsolation::studentNumber($email, 401, 600), 403);
            $student = Student::query()->where('email', $email)->firstOrFail();
            $registration = $event->registrations()->where('student_id', $student->id)->firstOrFail();
            $event->attendances()->where('student_id', $student->id)->delete();

            return response()->json($qr->generate($registration, $event->openAttendanceSession()->firstOrFail()));
        }

        if ($workflow === 'payment') {
            $this->organization($request, $event);
            $registration = $this->paymentRegistration($request, $event);
            $registration->update(['payment_status' => 'unpaid', 'fee_paid_at' => null, 'receipt_snapshot' => null, 'payment_remarks' => null]);

            return response()->json(['registration_id' => $registration->id]);
        }

        abort(404);
    }

    public function verify(StressTestRequest $request, Event $event, string $workflow, AttendanceQrService $qr): Response
    {
        StressTestIsolation::ensureEvent($event);

        $passed = match ($workflow) {
            'registration' => $this->registrationIsValid($request, $event),
            'capacity' => $this->capacityIsValid($request, $event),
            'qr' => $this->qrIsValid($request, $event, $qr),
            'attendance' => $this->attendanceIsValid($request, $event),
            'payment' => $this->paymentIsValid($request, $event),
            'report' => $this->reportIsValid($request, $event),
            'admin' => $this->adminIsValid($request, $event),
            default => abort(404),
        };

        abort_unless($passed, 409, 'The expected stress-test result was not persisted correctly.');
        $key = 'stress:'.config('volttest.isolated.run_id').':'.$workflow;
        Cache::add($key, 0, 3600);
        Cache::increment($key);

        return response()->noContent();
    }

    private function student(StressTestRequest $request, int $first, int $last): Student
    {
        $student = $request->user('student');
        abort_unless($student instanceof Student && StressTestIsolation::studentNumber($student->email, $first, $last), 403);

        return $student;
    }

    private function organization(StressTestRequest $request, Event $event): void
    {
        abort_unless($request->user('organization')?->id === $event->organization_id, 403);
    }

    private function paymentRegistration(StressTestRequest $request, Event $event): EventRegistration
    {
        $email = (string) $request->validated('email');
        abort_unless(StressTestIsolation::studentNumber($email, 601, 800), 403);

        return $event->registrations()->whereHas('student', fn ($query) => $query->where('email', $email))->firstOrFail();
    }

    private function registrationIsValid(StressTestRequest $request, Event $event): bool
    {
        $student = $this->student($request, 201, 400);
        $registrations = $event->registrations()->where('student_id', $student->id)->get();

        return $registrations->count() === 1 && $registrations->first()->status === 'registered'
            && $registrations->first()->registered_at !== null
            && $event->registrations()->whereIn('status', ['registered', 'waitlisted'])->count() <= $event->max_participants;
    }

    private function capacityIsValid(StressTestRequest $request, Event $event): bool
    {
        $student = $this->student($request, 201, 400);
        $capacityEvent = StressTestIsolation::capacityEvent($event);

        return $capacityEvent->registrations()->whereIn('status', ['registered', 'waitlisted'])->count() === $capacityEvent->max_participants
            && ! $capacityEvent->registrations()->where('student_id', $student->id)->exists();
    }

    private function qrIsValid(StressTestRequest $request, Event $event, AttendanceQrService $qr): bool
    {
        $student = $this->student($request, 1, 200);
        $payload = $this->displayedQrPayload((string) $request->validated('token'), $qr);

        return $payload !== null && ($payload['student_id'] ?? null) === $student->id
            && ($payload['event_id'] ?? null) === $event->id
            && $event->registrations()->whereKey($payload['registration_id'] ?? 0)->where('student_id', $student->id)->where('status', 'registered')->exists()
            && $event->attendanceSessions()->whereKey($payload['attendance_session_id'] ?? 0)->where('status', 'open')->exists();
    }

    /**
     * Allow one transport window when verifying a displayed response, while real scans remain strict.
     *
     * @return array<string, mixed>|null
     */
    private function displayedQrPayload(string $token, AttendanceQrService $qr): ?array
    {
        $json = base64_decode($token, true);
        if ($json === false) {
            return null;
        }
        try {
            $decoded = json_decode($json, true, flags: JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return null;
        }
        if (! is_array($decoded) || ! is_array($decoded['payload'] ?? null) || ! is_string($decoded['signature'] ?? null)) {
            return null;
        }
        if (($payload = $qr->validate($token)) !== null) {
            return $payload;
        }
        $previousWindow = (int) floor(now()->timestamp / AttendanceQrService::WINDOW_SECONDS) - 1;
        if (($decoded['payload']['window'] ?? null) !== $previousWindow) {
            return null;
        }
        $signature = hash_hmac('sha256', json_encode($decoded['payload'], JSON_THROW_ON_ERROR), (string) config('app.key'));

        return hash_equals($signature, $decoded['signature']) ? $decoded['payload'] : null;
    }

    private function attendanceIsValid(StressTestRequest $request, Event $event): bool
    {
        $this->organization($request, $event);
        $email = (string) $request->validated('email');
        abort_unless(StressTestIsolation::studentNumber($email, 401, 600), 403);
        $records = $event->attendances()->whereHas('student', fn ($query) => $query->where('email', $email))->get();

        return $records->count() === 1 && $records->first()->method === 'qr_code'
            && $records->first()->checked_in_at !== null
            && $records->first()->checked_in_by_id === $request->user('organization')->id
            && $records->first()->checked_in_by_type === $request->user('organization')->getMorphClass();
    }

    private function paymentIsValid(StressTestRequest $request, Event $event): bool
    {
        $this->organization($request, $event);
        $registration = $this->paymentRegistration($request, $event);

        return $registration->payment_status === 'paid' && $registration->fee_paid_at !== null
            && data_get($registration->receipt_snapshot, 'paid_at') === $registration->fee_paid_at->toIso8601String()
            && data_get($registration->receipt_snapshot, 'receipt_number') === sprintf('EH-%06d', $registration->id)
            && (float) data_get($registration->receipt_snapshot, 'fee') === (float) $event->fee
            && data_get($registration->receipt_snapshot, 'payer.student_number') === $registration->student->student_number;
    }

    private function reportIsValid(StressTestRequest $request, Event $event): bool
    {
        $this->organization($request, $event);

        return app(StressTestReport::class)->matchesDatabase($request, $event);
    }

    private function adminIsValid(StressTestRequest $request, Event $event): bool
    {
        abort_unless($request->user('admin')?->email === 'testadmin@eventhub.test', 403);

        return (bool) $event->is_featured;
    }
}
