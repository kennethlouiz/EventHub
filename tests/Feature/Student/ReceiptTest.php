<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('student receipts page lists only paid fee registrations', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $paidEvent = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 200.00,
    ]);

    $paidRegistration = EventRegistration::factory()->feePaid()->create([
        'event_id' => $paidEvent->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.receipts'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/receipts')
            ->has('receipts.data', 1)
            ->where('receipts.data.0.id', $paidRegistration->id)
            ->where('receipts.data.0.receipt_number', sprintf('EH-%06d', $paidRegistration->id))
            ->where('receipts.data.0.fee', 200)
        );
});

test('student receipts page excludes unpaid fee registrations', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $paidEvent = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => 200.00,
    ]);

    EventRegistration::factory()->create([
        'event_id' => $paidEvent->id,
        'student_id' => $student->id,
        'status' => 'registered',
        'fee_paid_at' => null,
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.receipts'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/receipts')
            ->has('receipts.data', 0)
        );
});

test('student receipts page excludes free event registrations', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $freeEvent = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'fee' => null,
    ]);

    EventRegistration::factory()->feePaid()->create([
        'event_id' => $freeEvent->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.receipts'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/receipts')
            ->has('receipts.data', 0)
        );
});

test('student attendance route no longer exists', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get('/student/attendance')
        ->assertNotFound();
});

test('student can open a dedicated receipt for their paid registration', function (string $status) {
    $student = Student::factory()->create(['name' => 'Receipt Owner']);
    $organization = Organization::factory()->create(['name' => 'Computer Science Society']);
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'EventHub Summit',
        'fee' => 250,
    ]);
    $registration = EventRegistration::factory()->feePaid()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => $status,
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.receipts.show', $registration))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/receipt')
            ->where('receipt.data.id', $registration->id)
            ->where('receipt.data.receipt_number', sprintf('EH-%06d', $registration->id))
            ->where('receipt.data.fee', 250)
            ->where('receipt.data.event.title', 'EventHub Summit')
            ->where('receipt.data.event.organization.name', 'Computer Science Society')
            ->where('receipt.data.paid_at', $registration->fee_paid_at->toIso8601String())
            ->where('auth.user.name', 'Receipt Owner')
        );
})->with(['registered', 'waitlisted']);

test('student cannot open another students receipt', function () {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create(['fee' => 250]);
    $registration = EventRegistration::factory()->feePaid()->create(['event_id' => $event->id]);

    $this->actingAs($student, 'student')
        ->get(route('student.receipts.show', $registration))
        ->assertNotFound();
});

test('student cannot open an ineligible receipt', function (string $status, ?int $fee, bool $paid) {
    $student = Student::factory()->create();
    $event = Event::factory()->published()->create(['fee' => $fee]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => $status,
        'fee_paid_at' => $paid ? now() : null,
    ]);

    $this->actingAs($student, 'student')
        ->get(route('student.receipts.show', $registration))
        ->assertNotFound();
})->with([
    'unpaid' => ['registered', 250, false],
    'free' => ['registered', null, true],
    'zero fee' => ['registered', 0, true],
    'cancelled' => ['cancelled', 250, true],
]);

test('missing receipts return not found and guests must sign in', function () {
    $registration = EventRegistration::factory()->create();

    $this->get(route('student.receipts.show', $registration))
        ->assertRedirect(route('login'));

    $this->actingAs(Student::factory()->create(), 'student')
        ->get(route('student.receipts.show', 999999))
        ->assertNotFound();
});
