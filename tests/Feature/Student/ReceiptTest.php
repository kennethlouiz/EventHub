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
