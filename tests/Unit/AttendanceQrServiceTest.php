<?php

namespace Tests\Unit;

use App\Models\AttendanceSession;
use App\Models\EventRegistration;
use App\Services\AttendanceQrService;
use Carbon\Carbon;
use Tests\TestCase;

class AttendanceQrServiceTest extends TestCase
{
    private AttendanceQrService $service;

    protected function setUp(): void
    {
        parent::setUp();
        $this->service = new AttendanceQrService;
    }

    public function test_generates_valid_token_structure(): void
    {
        $registration = new EventRegistration([
            'id' => 101,
            'event_id' => 5,
            'student_id' => 42,
        ]);
        $registration->id = 101;

        $session = new AttendanceSession([
            'id' => 7,
            'event_id' => 5,
        ]);
        $session->id = 7;

        $result = $this->service->generate($registration, $session);

        $this->assertArrayHasKey('token', $result);
        $this->assertArrayHasKey('expires_in', $result);
        $this->assertSame(10, AttendanceQrService::WINDOW_SECONDS);
        $this->assertSame(AttendanceQrService::WINDOW_SECONDS, $result['window_seconds']);
        $this->assertGreaterThan(0, $result['expires_in']);
        $this->assertLessThanOrEqual(AttendanceQrService::WINDOW_SECONDS, $result['expires_in']);
    }

    public function test_validates_token_within_current_time_window(): void
    {
        $registration = new EventRegistration([
            'id' => 202,
            'event_id' => 10,
            'student_id' => 55,
        ]);
        $registration->id = 202;

        $session = new AttendanceSession([
            'id' => 12,
            'event_id' => 10,
        ]);
        $session->id = 12;

        $generated = $this->service->generate($registration, $session);
        $payload = $this->service->validate($generated['token']);

        $this->assertNotNull($payload);
        $this->assertSame(202, $payload['registration_id']);
        $this->assertSame(10, $payload['event_id']);
        $this->assertSame(55, $payload['student_id']);
        $this->assertSame(12, $payload['attendance_session_id']);
        $this->assertArrayHasKey('window', $payload);
    }

    public function test_rejects_expired_token_when_time_window_passes(): void
    {
        Carbon::setTestNow('2026-09-27 12:00:00');

        $registration = new EventRegistration([
            'id' => 303,
            'event_id' => 20,
            'student_id' => 77,
        ]);
        $registration->id = 303;

        $session = new AttendanceSession([
            'id' => 15,
            'event_id' => 20,
        ]);
        $session->id = 15;

        $generated = $this->service->generate($registration, $session);

        // Move time past the 10-second window
        Carbon::setTestNow('2026-09-27 12:00:11');

        $payload = $this->service->validate($generated['token']);

        $this->assertNull($payload);

        Carbon::setTestNow(); // Reset test time
    }

    public function test_rejects_tampered_payload(): void
    {
        $registration = new EventRegistration([
            'id' => 404,
            'event_id' => 30,
            'student_id' => 88,
        ]);
        $registration->id = 404;

        $session = new AttendanceSession([
            'id' => 18,
            'event_id' => 30,
        ]);
        $session->id = 18;

        $generated = $this->service->generate($registration, $session);
        $decoded = json_decode(base64_decode($generated['token']), true);

        // Tamper student_id without updating HMAC signature
        $decoded['payload']['student_id'] = 999;
        $tamperedToken = base64_encode(json_encode($decoded));

        $payload = $this->service->validate($tamperedToken);

        $this->assertNull($payload);
    }

    public function test_rejects_tampered_signature(): void
    {
        $registration = new EventRegistration([
            'id' => 505,
            'event_id' => 40,
            'student_id' => 99,
        ]);
        $registration->id = 505;

        $session = new AttendanceSession([
            'id' => 22,
            'event_id' => 40,
        ]);
        $session->id = 22;

        $generated = $this->service->generate($registration, $session);
        $decoded = json_decode(base64_decode($generated['token']), true);

        $decoded['signature'] = 'invalid_tampered_signature';
        $tamperedToken = base64_encode(json_encode($decoded));

        $this->assertNull($this->service->validate($tamperedToken));
    }

    public function test_rejects_malformed_tokens(): void
    {
        $this->assertNull($this->service->validate(''));
        $this->assertNull($this->service->validate('not_base_64!!!'));
        $this->assertNull($this->service->validate(base64_encode('plain string not json')));
        $this->assertNull($this->service->validate(base64_encode(json_encode(['unexpected' => 'structure']))));
    }

    public function test_rejects_token_signed_with_different_app_key(): void
    {
        $registration = new EventRegistration(['id' => 606, 'event_id' => 50, 'student_id' => 12]);
        $registration->id = 606;

        $session = new AttendanceSession(['id' => 25, 'event_id' => 50]);
        $session->id = 25;

        config(['app.key' => 'base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=']);
        $generated = $this->service->generate($registration, $session);

        config(['app.key' => 'base64:BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=']);
        $this->assertNull($this->service->validate($generated['token']));
    }
}
