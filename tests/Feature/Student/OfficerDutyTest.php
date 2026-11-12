<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;

test('guest is redirected when opening organization tools', function () {
    $this->get(route('organization.events.index'))
        ->assertRedirect(route('login'));
});

test('non-officer student cannot enter a workspace or open organization tools', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();

    $this->actingAs($student, 'student')
        ->post(route('student.organizations.workspace', $organization), ['duty' => 'events'])
        ->assertForbidden();

    $this->actingAs($student, 'student')
        ->get(route('organization.events.index'))
        ->assertForbidden();
});

test('officer without a duty cannot enter that workspace', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    OrganizationOfficer::factory()->withDuties(['attendance'])->create([
        'organization_id' => $organization->id,
        'student_id' => $student->id,
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.organizations.workspace', $organization), ['duty' => 'events'])
        ->assertForbidden();
});

test('officer with events duty can create an event stamped with their name', function () {
    $student = Student::factory()->create(['name' => 'Ana Cruz']);
    $organization = Organization::factory()->create();
    OrganizationOfficer::factory()->withDuties(['events'])->create([
        'organization_id' => $organization->id,
        'student_id' => $student->id,
        'position' => 'Vice President',
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.organizations.workspace', $organization), ['duty' => 'events'])
        ->assertRedirect(route('organization.events.index'));

    $this->actingAs($student, 'student')
        ->get(route('organization.events.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events')
            ->where('auth.workspace.position', 'Vice President')
        );

    $this->actingAs($student, 'student')
        ->post(route('organization.events.store'), [
            'title' => 'Officer Workshop',
            'category' => 'workshop',
            'status' => 'draft',
            'venue' => 'Building B Room 204',
            'start_datetime' => now()->addWeek()->format('Y-m-d H:i:s'),
            'end_datetime' => now()->addWeek()->addHours(2)->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect(route('organization.events.index'));

    $event = Event::query()->where('title', 'Officer Workshop')->first();

    expect($event)->not->toBeNull()
        ->and($event->organization_id)->toBe($organization->id)
        ->and($event->last_actor_name)->toBe('Ana Cruz')
        ->and($event->last_actor_id)->toBe($student->id);

    $this->actingAs($student, 'student')
        ->get(route('organization.events.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('recentEvents.data', fn ($events) => collect($events)->contains(
                fn ($item) => $item['title'] === 'Officer Workshop'
                    && $item['last_actor']['name'] === 'Ana Cruz'
            ))
        );
});

test('organization account edit stamps the organization name', function () {
    $organization = Organization::factory()->create(['name' => 'CCS Student Council']);
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Org Owned Event',
        'category' => 'workshop',
        'status' => 'draft',
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.update', $event), [
            'title' => 'Org Owned Event Updated',
            'category' => 'workshop',
            'status' => 'draft',
            'venue' => 'Main Hall',
            'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
            'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
            'is_featured' => '0',
            'attendance_required' => '1',
        ])
        ->assertRedirect(route('organization.events.show', $event));

    expect($event->fresh()->last_actor_name)->toBe('CCS Student Council');
});

test('officer cannot open organization profile or manage officers', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    OrganizationOfficer::factory()->withDuties(['events'])->create([
        'organization_id' => $organization->id,
        'student_id' => $student->id,
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.organizations.workspace', $organization), ['duty' => 'events']);

    $this->actingAs($student, 'student')
        ->get(route('organization.profile'))
        ->assertForbidden();

    $this->actingAs($student, 'student')
        ->post(route('organization.officers.store'), [
            'student_id' => Student::factory()->create()->id,
            'position' => 'Hacker',
        ])
        ->assertForbidden();
});

test('officer with only attendance can browse events but cannot edit them', function () {
    $student = Student::factory()->create();
    $organization = Organization::factory()->create();
    OrganizationOfficer::factory()->withDuties(['attendance'])->create([
        'organization_id' => $organization->id,
        'student_id' => $student->id,
    ]);

    $this->actingAs($student, 'student')
        ->post(route('student.organizations.workspace', $organization), ['duty' => 'attendance'])
        ->assertRedirect(route('organization.attendance'));

    $this->actingAs($student, 'student')
        ->get(route('organization.events.index'))
        ->assertOk();

    $this->actingAs($student, 'student')
        ->get(route('organization.events.create'))
        ->assertForbidden();
});
