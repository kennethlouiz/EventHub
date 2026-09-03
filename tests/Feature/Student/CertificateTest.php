<?php

use App\Models\Certificate;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;

test('guests are redirected from student certificates', function () {
    $this->get(route('student.certificates'))
        ->assertRedirect(route('login'));
});

test('student certificates page lists only their issued certificates', function () {
    $student = Student::factory()->create(['name' => 'Certificate Owner']);
    $other = Student::factory()->create();
    $event = Event::factory()->completed()->create(['title' => 'Summit 2026']);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $owned = Certificate::issueFor($event, $student);
    Certificate::issueFor($event, $other);

    $this->actingAs($student, 'student')
        ->get(route('student.certificates'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/certificates')
            ->has('certificates.data', 1)
            ->where('certificates.data.0.id', $owned->id)
            ->where('certificates.data.0.event_title', 'Summit 2026')
            ->where('certificates.data.0.student_name', 'Certificate Owner')
            ->where('studentName', 'Certificate Owner')
        );
});

test('issuing a certificate twice does not create a duplicate', function () {
    $event = Event::factory()->completed()->create();
    $student = Student::factory()->create();

    Certificate::issueFor($event, $student);
    Certificate::issueFor($event, $student);

    expect(
        Certificate::query()
            ->where('event_id', $event->id)
            ->where('student_id', $student->id)
            ->count(),
    )->toBe(1);
});

test('another student cannot see someone else certificates', function () {
    $owner = Student::factory()->create();
    $viewer = Student::factory()->create();
    $event = Event::factory()->completed()->create();

    Certificate::issueFor($event, $owner);

    $this->actingAs($viewer, 'student')
        ->get(route('student.certificates'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/certificates')
            ->has('certificates.data', 0)
        );
});
