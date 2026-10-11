<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Support\Venues;

test('organization can create an event with department fee exemption', function () {
    $organization = Organization::factory()->create();

    $response = $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Tech Summit 2026',
            'category' => 'academic',
            'venue' => Venues::OPTIONS[0],
            'start_datetime' => now()->addDays(5)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addDays(5)->addHours(3)->format('Y-m-d H:i:s'),
            'fee' => '150.00',
            'fee_exempted_departments' => ['CCS'],
            'fee_exempted_programs' => [],
            'restrict_departments' => '0',
            'is_featured' => '0',
            'attendance_required' => '1',
        ]);

    $response->assertRedirect();

    $event = Event::where('title', 'Tech Summit 2026')->first();
    expect($event)->not->toBeNull()
        ->and((float) $event->fee)->toBe(150.0)
        ->and($event->fee_exempted_departments)->toBe(['CCS'])
        ->and($event->fee_exempted_programs)->toBeNull();
});

test('organization can create an event with program-specific fee exemption', function () {
    $organization = Organization::factory()->create();

    $response = $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Coding Bootcamp',
            'category' => 'academic',
            'venue' => Venues::OPTIONS[0],
            'start_datetime' => now()->addDays(6)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addDays(6)->addHours(4)->format('Y-m-d H:i:s'),
            'fee' => '200.00',
            'fee_exempted_departments' => ['CCS'],
            'fee_exempted_programs' => ['BSCS'],
            'restrict_departments' => '0',
            'is_featured' => '0',
            'attendance_required' => '1',
        ]);

    $response->assertRedirect();

    $event = Event::where('title', 'Coding Bootcamp')->first();
    expect($event)->not->toBeNull()
        ->and((float) $event->fee)->toBe(200.0)
        ->and($event->fee_exempted_departments)->toBe(['CCS'])
        ->and($event->fee_exempted_programs)->toBe(['BSCS']);
});

test('fee-exempt student from fully exempted department gets waived registration', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 100.00,
        'fee_exempted_departments' => ['CCS'],
        'fee_exempted_programs' => null,
        'allowed_departments' => null,
        'start_datetime' => now()->addDays(3),
        'end_datetime' => now()->addDays(3)->addHours(2),
    ]);

    $ccsStudent = Student::factory()->create([
        'department' => 'CCS',
        'course' => 'Bachelor of Science in Information Technology',
    ]);

    expect($event->isStudentFeeExempt($ccsStudent))->toBeTrue();

    $this->actingAs($ccsStudent, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect();

    $registration = EventRegistration::where('event_id', $event->id)
        ->where('student_id', $ccsStudent->id)
        ->first();

    expect($registration)->not->toBeNull()
        ->and($registration->payment_status)->toBe('waived')
        ->and($registration->payment_remarks)->toBe('Fee Exempted (Department/Program Exemption)');
});

test('program-specific exemption correctly waives matching student and charges non-matching student in same department', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 75.00,
        'fee_exempted_departments' => ['CCS'],
        'fee_exempted_programs' => ['BSCS'],
        'allowed_departments' => null,
        'start_datetime' => now()->addDays(3),
        'end_datetime' => now()->addDays(3)->addHours(2),
    ]);

    $bscsStudent = Student::factory()->create([
        'department' => 'CCS',
        'course' => 'Bachelor of Science in Computer Science',
    ]);

    $bsitStudent = Student::factory()->create([
        'department' => 'CCS',
        'course' => 'Bachelor of Science in Information Technology',
    ]);

    expect($event->isStudentFeeExempt($bscsStudent))->toBeTrue()
        ->and($event->isStudentFeeExempt($bsitStudent))->toBeFalse();

    // Register BSCS (exempt)
    $this->actingAs($bscsStudent, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect();

    $bscsReg = EventRegistration::where('event_id', $event->id)
        ->where('student_id', $bscsStudent->id)
        ->first();

    expect($bscsReg)->not->toBeNull()
        ->and($bscsReg->payment_status)->toBe('waived')
        ->and($bscsReg->payment_remarks)->toBe('Fee Exempted (Department/Program Exemption)');

    // Register BSIT (non-exempt)
    $this->actingAs($bsitStudent, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect();

    $bsitReg = EventRegistration::where('event_id', $event->id)
        ->where('student_id', $bsitStudent->id)
        ->first();

    expect($bsitReg)->not->toBeNull()
        ->and($bsitReg->payment_status)->toBe('unpaid');
});

test('non-exempt department student is charged standard fee', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 50.00,
        'fee_exempted_departments' => ['CCS'],
        'fee_exempted_programs' => null,
        'allowed_departments' => null,
        'start_datetime' => now()->addDays(3),
        'end_datetime' => now()->addDays(3)->addHours(2),
    ]);

    $ceaStudent = Student::factory()->create([
        'department' => 'CEA',
        'course' => 'Bachelor of Science in Civil Engineering',
    ]);

    expect($event->isStudentFeeExempt($ceaStudent))->toBeFalse();

    $this->actingAs($ceaStudent, 'student')
        ->post(route('student.events.register', $event))
        ->assertRedirect();

    $registration = EventRegistration::where('event_id', $event->id)
        ->where('student_id', $ceaStudent->id)
        ->first();

    expect($registration)->not->toBeNull()
        ->and($registration->payment_status)->toBe('unpaid');
});

test('clearing event fee removes fee exemptions on update', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'fee' => 100.00,
        'fee_exempted_departments' => ['CCS'],
        'fee_exempted_programs' => ['BSCS'],
    ]);

    $response = $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), [
            'title' => $event->title,
            'category' => $event->category,
            'venue' => $event->venue ?? Venues::OPTIONS[0],
            'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
            'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
            'fee' => '',
            'restrict_departments' => '0',
            'is_featured' => '0',
            'attendance_required' => '1',
        ]);

    $response->assertRedirect();

    $event->refresh();
    expect($event->fee)->toBeNull()
        ->and($event->fee_exempted_departments)->toBeNull()
        ->and($event->fee_exempted_programs)->toBeNull();
});

test('existing unpaid registration from exempted department automatically syncs to waived on event update and participants view', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 150.00,
        'fee_exempted_departments' => null,
        'fee_exempted_programs' => null,
    ]);

    $student = Student::factory()->create([
        'department' => 'College of Computer Studies (CCS)',
        'course' => 'Bachelor of Science in Information Technology',
    ]);

    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'payment_status' => 'unpaid',
        'status' => 'registered',
    ]);

    expect($registration->payment_status)->toBe('unpaid');

    // Update event to exempt CCS
    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), [
            'title' => $event->title,
            'category' => $event->category,
            'venue' => $event->venue ?? Venues::OPTIONS[0],
            'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
            'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
            'fee' => '150.00',
            'fee_exempted_departments' => ['CCS'],
            'fee_exempted_programs' => [],
            'restrict_departments' => '0',
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect();

    $registration->refresh();
    expect($registration->payment_status)->toBe('waived')
        ->and($registration->payment_remarks)->toBe('Fee Exempted (Department/Program Exemption)');

    // Visit participants workspace and verify participant resource payload
    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.participants', $event))
        ->assertOk();

    $response->assertInertia(fn ($page) => $page
        ->component('organization/events/participants')
        ->where('participants.data.0.payment_status', 'waived')
        ->where('participants.data.0.is_fee_waived', true)
    );
});

test('student with complex course string and full department label is correctly fee exempt', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 100.00,
        'fee_exempted_departments' => ['CCS'],
        'fee_exempted_programs' => ['BSIT'],
    ]);

    $student = Student::factory()->create([
        'department' => 'College of Computer Studies (CCS)',
        'course' => 'Bachelor of Science In Information Technology 4thE',
    ]);

    expect($event->isStudentFeeExempt($student))->toBeTrue();
});

test('fee exemptions are removed when event is exclusive to specific departments', function () {
    $organization = Organization::factory()->create();

    $response = $this->actingAs($organization, 'organization')
        ->post(route('organization.events.store'), [
            'title' => 'Exclusive Department Seminar',
            'category' => 'academic',
            'venue' => Venues::OPTIONS[0],
            'start_datetime' => now()->addDays(5)->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addDays(5)->addHours(3)->format('Y-m-d H:i:s'),
            'fee' => '100.00',
            'fee_exempted_departments' => ['CCS'],
            'fee_exempted_programs' => [],
            'restrict_departments' => '1',
            'allowed_departments' => ['CCS'],
            'is_featured' => '0',
            'attendance_required' => '1',
        ]);

    $response->assertRedirect();

    $event = Event::where('title', 'Exclusive Department Seminar')->first();
    expect($event)->not->toBeNull()
        ->and((float) $event->fee)->toBe(100.0)
        ->and($event->allowed_departments)->toBe(['CCS'])
        ->and($event->fee_exempted_departments)->toBeNull()
        ->and($event->fee_exempted_programs)->toBeNull();
});
