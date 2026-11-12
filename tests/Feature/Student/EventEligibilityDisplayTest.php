<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;

test('unrestricted events expose no department rows and ignore saved program restrictions', function (?array $departments) {
    $student = Student::factory()->create(['department' => 'CCS', 'course' => 'BSCS']);
    $event = Event::factory()->published()->create(['allowed_departments' => $departments, 'allowed_programs' => ['BSIT']]);

    $this->actingAs($student, 'student')->get(route('student.events.show', $event))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('event.data.eligibility_departments', [])
        ->where('event.data.is_open_to_all_departments', true)
        ->where('event.data.can_register', true)
        );
})->with([[null], [[]]]);

test('selected departments expose separate full names in their saved order', function () {
    $event = Event::factory()->published()->create([
        'allowed_departments' => ['CAS', 'CCS', 'CEA', 'CHS', 'CTHBM'],
        'allowed_programs' => [],
    ]);
    $this->actingAs(Student::factory()->create(), 'student')->get(route('student.events.show', $event))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->has('event.data.eligibility_departments', 5)
        ->where('event.data.eligibility_departments.0', ['code' => 'CAS', 'label' => 'College of Arts and Sciences', 'programs' => []])
        ->where('event.data.eligibility_departments.1', ['code' => 'CCS', 'label' => 'College of Computer Studies', 'programs' => []])
        ->where('event.data.eligibility_departments.2.label', 'College of Engineering and Architecture')
        ->where('event.data.eligibility_departments.3.label', 'College of Health Sciences')
        ->where('event.data.eligibility_departments.4.label', 'College of Tourism, Hospitality and Business Management')
        );
});

test('mixed program restrictions are grouped per department on every student event list', function () {
    $student = Student::factory()->create(['department' => 'CHS', 'course' => 'BSN']);
    $event = Event::factory()->published()->create([
        'allowed_departments' => ['CCS', 'CHS'], 'allowed_programs' => ['BSIT'],
        'start_datetime' => now()->addWeek(), 'end_datetime' => now()->addWeek()->addHours(3),
        'max_participants' => 100,
    ]);
    $expected = [
        ['code' => 'CCS', 'label' => 'College of Computer Studies', 'programs' => [['code' => 'BSIT', 'name' => 'Bachelor of Science in Information Technology']]],
        ['code' => 'CHS', 'label' => 'College of Health Sciences', 'programs' => []],
    ];
    $this->actingAs($student, 'student');
    foreach ([
        ['student.events.show', [$event], 'event.data'],
        ['student.events', [], 'events.data.0'],
        ['student.dashboard', [], 'recommendedEvents.data.0'],
    ] as [$routeName, $parameters, $path]) {
        $this->get(route($routeName, $parameters))->assertOk()->assertInertia(fn ($page) => $page
            ->where($path.'.eligibility_departments', $expected)
            ->where($path.'.can_register', true)
            ->where($path.'.max_participants', 100)
            ->where($path.'.registrations_count', 0)
            ->has($path.'.allowed_department_labels', 2)
        );
    }

    EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $student->id, 'status' => 'registered']);
    $this->get(route('student.my-events'))->assertOk()->assertInertia(fn ($page) => $page
        ->where('events.data.0.eligibility_departments', $expected)
        ->where('events.data.0.registrations_count', 1)
        ->where('events.data.0.my_status', 'upcoming')
    );
});

test('eligibility rows preserve canonical mixed case programs and shared program membership', function () {
    $event = Event::factory()->published()->create([
        'allowed_departments' => ['CEA', 'CTHBM', 'BUHI'],
        'allowed_programs' => ['BSArch', 'BSOA'],
    ]);
    $this->actingAs(Student::factory()->create(), 'student')->get(route('student.events.show', $event))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('event.data.eligibility_departments.0.programs', [['code' => 'BSArch', 'name' => 'Bachelor of Science in Architecture']])
        ->where('event.data.eligibility_departments.1.programs', [['code' => 'BSOA', 'name' => 'Bachelor of Science in Office Administration']])
        ->where('event.data.eligibility_departments.2.programs', [['code' => 'BSOA', 'name' => 'Bachelor of Science in Office Administration']])
        );
});

test('display metadata does not grant registration to an excluded program', function () {
    $student = Student::factory()->create(['department' => 'CCS', 'course' => 'BSCS']);
    $event = Event::factory()->published()->create([
        'allowed_departments' => ['CCS'], 'allowed_programs' => ['BSIT', 'BSN'],
        'accepts_registrations' => true, 'registration_deadline' => now()->addDays(2),
    ]);
    $this->actingAs($student, 'student')->get(route('student.events.show', $event))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('event.data.can_register', false)
        ->where('event.data.eligibility_departments.0.programs', [['code' => 'BSIT', 'name' => 'Bachelor of Science in Information Technology']])
        );
    $this->post(route('student.events.register', $event))->assertRedirect()->assertSessionHas('toast_error');
    $this->assertDatabaseMissing('event_registrations', ['event_id' => $event->id, 'student_id' => $student->id]);
});
