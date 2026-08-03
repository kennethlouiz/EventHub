<?php

use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\Organization;

test('organization can create attendance sessions for events with attendance required', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.store', $event), [
            'name' => 'Morning',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $this->assertDatabaseHas('attendance_sessions', [
        'event_id' => $event->id,
        'name' => 'Morning',
        'status' => AttendanceSession::STATUS_SCHEDULED,
    ]);
});

test('organization cannot create attendance sessions when attendance is not required', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => false,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.store', $event), [
            'name' => 'Morning',
        ])
        ->assertForbidden();
});

test('opening a session closes any previously open session on the same event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);

    $morning = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Morning',
        'sort_order' => 1,
    ]);
    $noon = AttendanceSession::factory()->create([
        'event_id' => $event->id,
        'name' => 'Noon',
        'sort_order' => 2,
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.open', [$event, $noon]))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($morning->fresh()->status)->toBe(AttendanceSession::STATUS_CLOSED)
        ->and($noon->fresh()->status)->toBe(AttendanceSession::STATUS_OPEN);
});

test('organization can close an open attendance session', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
        'name' => 'Afternoon',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.attendance-sessions.close', [$event, $session]))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($session->fresh()->status)->toBe(AttendanceSession::STATUS_CLOSED)
        ->and($session->fresh()->closed_at)->not->toBeNull();
});

test('organization cannot delete an open attendance session', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
    ]);
    $session = AttendanceSession::factory()->open()->create([
        'event_id' => $event->id,
    ]);

    $this->actingAs($organization, 'organization')
        ->delete(route('organization.events.attendance-sessions.destroy', [$event, $session]))
        ->assertRedirect()
        ->assertSessionHas('toast_error');

    $this->assertDatabaseHas('attendance_sessions', ['id' => $session->id]);
});

test('attendance page lists events that require attendance', function () {
    $organization = Organization::factory()->create();
    $withAttendance = Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => true,
        'title' => 'Attendance Event',
    ]);
    Event::factory()->published()->create([
        'organization_id' => $organization->id,
        'attendance_required' => false,
        'title' => 'No Attendance Event',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.attendance', ['event' => $withAttendance->id]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/attendance')
            ->has('events', 1)
            ->where('selectedEventId', $withAttendance->id)
        );
});
