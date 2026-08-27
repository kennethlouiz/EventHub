<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('organization participants page returns students matching its department', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
    ]);
    $matchingStudent = Student::factory()->create([
        'name' => 'CCS Student',
        'department' => 'CCS',
    ]);
    $otherStudent = Student::factory()->create([
        'name' => 'Other Student',
        'department' => 'CEA',
    ]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $matchingStudent->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $otherStudent->id,
        'status' => 'registered',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.participants'))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->component('organization/participants')
            ->where('organizationDepartment', 'CCS')
            ->where('organizationStudents.data', fn ($students) => collect($students)
                ->pluck('name')
                ->contains('CCS Student'))
            ->where('organizationStudents.data', fn ($students) => ! collect($students)
                ->pluck('name')
                ->contains('Other Student'))
            ->has('events.data', 1)
        );
});

test('organization participants normalize course names and acronyms for display', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    Student::factory()->create([
        'department' => 'CCS',
        'course' => 'Bachelor of Science in Information Technology',
    ]);
    Student::factory()->create([
        'department' => 'CCS',
        'course' => 'BSCS',
    ]);
    Student::factory()->create([
        'department' => 'CCS',
        'course' => 'Custom Program',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.participants'))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->where('organizationStudents.data', fn ($students) => collect($students)
                ->contains(fn ($student) => $student['course'] === 'Bachelor of Science in Information Technology'
                    && $student['course_code'] === 'BSIT'
                    && $student['course_name'] === 'Bachelor of Science in Information Technology'
                    && str_contains($student['course_search'], 'BSIT')))
            ->where('organizationStudents.data', fn ($students) => collect($students)
                ->contains(fn ($student) => $student['course'] === 'BSCS'
                    && $student['course_code'] === 'BSCS'
                    && $student['course_name'] === 'Bachelor of Science in Computer Science'))
            ->where('organizationStudents.data', fn ($students) => collect($students)
                ->contains(fn ($student) => $student['course'] === 'Custom Program'
                    && $student['course_code'] === 'Custom Program'
                    && $student['course_name'] === 'Custom Program'))
        );
});

test('organization participants include students with full department labels', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $student = Student::factory()->create([
        'name' => 'Full Label Student',
        'department' => 'College of Computer Studies (CCS)',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.participants'))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->where('organizationStudents.data', fn ($students) => collect($students)
                ->pluck('id')
                ->contains($student->id))
        );
});

test('event participants include persisted activity details', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
    ]);
    $student = Student::factory()->create();
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'waitlisted',
        'registered_at' => now()->subHour(),
        'updated_at' => now()->subMinutes(5),
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.participants', $event))
        ->assertSuccessful()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/participants')
            ->where('participants.data.0.id', $registration->id)
            ->where('participants.data.0.status', 'waitlisted')
            ->where('participants.data.0.last_activity_at', fn ($value) => is_string($value))
            ->where('participants.data.0.attendance', null)
        );
});
