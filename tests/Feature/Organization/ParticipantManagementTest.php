<?php

use App\Models\Attendance;
use App\Models\AttendanceSession;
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

test('organization can export event participants as CSV with signature column and customizable filters', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'Tech Summit 2026',
    ]);

    $matchingStudent = Student::factory()->create([
        'name' => 'Kenneth Louis Bermido',
        'student_number' => '221001164',
        'department' => 'College of Computer Studies (CCS)',
        'course' => 'Bachelor of Science in Information Technology',
        'year_level' => '4th',
        'section' => 'E',
    ]);
    $otherStudent = Student::factory()->create([
        'name' => 'Another Student',
        'student_number' => '221005555',
        'department' => 'CCS',
        'course' => 'BSCS',
        'year_level' => '2nd',
        'section' => 'B',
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

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.participants.export', [
            'event' => $event->id,
            'format' => 'csv',
            'department' => 'CCS',
            'course' => 'BSIT',
            'year_level' => '4th',
            'section' => 'E',
            'include_signature' => '1',
        ]));

    $response->assertOk();
    $content = $response->streamedContent();
    expect($content)
        ->toContain('Student Name')
        ->toContain('Course')
        ->toContain('Year Level')
        ->toContain('Section')
        ->toContain('Signature')
        ->toContain('Kenneth Louis Bermido')
        ->toContain('221001164')
        ->not->toContain('Another Student');
});

test('organization can export event participants as PDF', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'title' => 'PDF Participants Event',
    ]);
    $student = Student::factory()->create([
        'name' => 'Mechelle Villamero',
        'student_number' => '221007977',
        'department' => 'CCS',
        'course' => 'BSIT',
        'year_level' => '4th',
        'section' => 'E',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.participants.export', [
            'event' => $event->id,
            'format' => 'pdf',
            'department' => 'CCS',
            'course' => 'BSIT',
            'year_level' => '4th',
            'section' => 'E',
            'include_signature' => '1',
        ]));

    $response->assertOk();
    expect($response->headers->get('content-type'))->toContain('application/pdf');
});

test('organization can sort participants export alphabetically and filter by late attendance status', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
        'start_time' => '07:00',
        'end_time' => '09:00',
    ]);

    $studentZ = Student::factory()->create([
        'name' => 'Zoe Alvarez',
        'department' => 'CCS',
    ]);
    $studentA = Student::factory()->create([
        'name' => 'Adam Reyes',
        'department' => 'CEA',
    ]);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $studentZ->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $studentA->id,
        'status' => 'registered',
    ]);

    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $studentZ->id,
        'status' => Attendance::STATUS_CHECKED_IN,
        'checked_in_at' => now()->setTime(8, 0, 0),
    ]);
    Attendance::factory()->create([
        'event_id' => $event->id,
        'attendance_session_id' => $session->id,
        'student_id' => $studentA->id,
        'status' => Attendance::STATUS_LATE,
        'checked_in_at' => now()->setTime(9, 20, 0),
    ]);

    $sortedResponse = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.participants.export', [
            'event' => $event->id,
            'sort' => 'name_asc',
        ]));

    $sortedContent = $sortedResponse->streamedContent();
    expect(strpos($sortedContent, 'Adam Reyes'))->toBeLessThan(strpos($sortedContent, 'Zoe Alvarez'));

    $lateResponse = $this->actingAs($organization, 'organization')
        ->get(route('organization.events.participants.export', [
            'event' => $event->id,
            'status' => 'late',
        ]));

    $lateContent = $lateResponse->streamedContent();
    expect($lateContent)
        ->toContain('Adam Reyes')
        ->toContain('Check-in, Late')
        ->not->toContain('Zoe Alvarez');
});
