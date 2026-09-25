<?php

use App\Models\Admin;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;

test('admin can view the dashboard with platform stats', function () {
    $admin = Admin::factory()->create();
    Organization::factory()->count(2)->create();
    Student::factory()->count(3)->create();
    Event::factory()->count(4)->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.dashboard'))
        ->assertOk();
});

test('admin organizations list reports institutional count separately', function () {
    $admin = Admin::factory()->create();
    Organization::factory()->count(2)->create();
    Organization::factory()->institutional()->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.organizations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/organizations')
            ->where('institutionalCount', 1)
        );
});

test('admin can filter organizations by department and affiliation', function () {
    $admin = Admin::factory()->create();
    Organization::factory()->create(['name' => 'CCS Club', 'department' => 'CCS', 'affiliation_type' => 'college']);
    Organization::factory()->create(['name' => 'CTHBM Club', 'department' => 'CTHBM', 'affiliation_type' => 'college']);
    Organization::factory()->institutional()->create(['name' => 'Inst Club']);

    // Filter by CCS
    $this->actingAs($admin, 'admin')
        ->get(route('admin.organizations', ['department' => 'CCS']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/organizations')
            ->where('filters.department', 'CCS')
            ->has('organizations.data', 1)
            ->where('organizations.data.0.name', 'CCS Club')
            ->where('organizations.meta.total', 1)
        );

    // Filter by institutional
    $this->actingAs($admin, 'admin')
        ->get(route('admin.organizations', ['department' => 'institutional']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/organizations')
            ->where('filters.department', 'institutional')
            ->has('organizations.data', 1)
            ->where('organizations.data.0.name', 'Inst Club')
            ->where('organizations.meta.total', 1)
        );
});

test('admin can filter organizations by status and search query', function () {
    $admin = Admin::factory()->create();
    Organization::factory()->create(['name' => 'Approved Org', 'status' => 'approved', 'email' => 'approved@test.com']);
    Organization::factory()->create(['name' => 'Pending Org', 'status' => 'pending', 'email' => 'pending@test.com']);

    // Filter by pending status
    $this->actingAs($admin, 'admin')
        ->get(route('admin.organizations', ['status' => 'pending']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/organizations')
            ->where('filters.status', 'pending')
            ->has('organizations.data', 1)
            ->where('organizations.data.0.name', 'Pending Org')
            ->where('organizations.meta.total', 1)
        );

    // Filter by search
    $this->actingAs($admin, 'admin')
        ->get(route('admin.organizations', ['search' => 'approved@test.com']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/organizations')
            ->where('filters.search', 'approved@test.com')
            ->has('organizations.data', 1)
            ->where('organizations.data.0.name', 'Approved Org')
            ->where('organizations.meta.total', 1)
        );
});

test('admin can approve an organization', function () {
    $admin = Admin::factory()->create();
    $organization = Organization::factory()->create(['status' => 'pending']);

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.organizations.update', $organization), ['status' => 'approved'])
        ->assertRedirect();

    expect($organization->fresh()->status)->toBe('approved');
});

test('admin can delete an organization', function () {
    $admin = Admin::factory()->create();
    $organization = Organization::factory()->create();

    $this->actingAs($admin, 'admin')
        ->delete(route('admin.organizations.destroy', $organization))
        ->assertRedirect();

    $this->assertDatabaseMissing('organizations', ['id' => $organization->id]);
});

test('admin can view the users list with only students', function () {
    $admin = Admin::factory()->create();
    Student::factory()->count(2)->create();
    Organization::factory()->count(2)->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.users'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/users')
            ->has('users', 2)
            ->where('users.0.type', 'student')
        );
});

test('admin can delete a student user', function () {
    $admin = Admin::factory()->create();
    $student = Student::factory()->create();

    $this->actingAs($admin, 'admin')
        ->delete(route('admin.users.destroy', ['type' => 'student', 'id' => $student->id]))
        ->assertRedirect();

    $this->assertDatabaseMissing('students', ['id' => $student->id]);
});

test('admin can view all events', function () {
    $admin = Admin::factory()->create();
    Event::factory()->count(5)->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.events'))
        ->assertOk();
});

test('admin can view event details via admin route', function () {
    $admin = Admin::factory()->create();
    $event = Event::factory()->create(['status' => 'published']);

    $this->actingAs($admin, 'admin')
        ->get(route('admin.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->has('event.data')
            ->where('event.data.id', $event->id)
        );
});

test('admin can view event details via student event route', function () {
    $admin = Admin::factory()->create();
    $event = Event::factory()->create(['status' => 'published']);

    $this->actingAs($admin, 'admin')
        ->get(route('student.events.show', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/events/show')
            ->has('event.data')
            ->where('event.data.id', $event->id)
        );
});

test('admin can cancel an event', function () {
    $admin = Admin::factory()->create();
    $event = Event::factory()->create(['status' => 'published']);
    $registeredStudent = Student::factory()->create();
    $cancelledStudent = Student::factory()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $registeredStudent->id,
        'status' => 'registered',
    ]);
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $cancelledStudent->id,
        'status' => 'cancelled',
    ]);

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.events.update', $event), ['status' => 'cancelled'])
        ->assertRedirect();

    expect($event->fresh()->status)->toBe('cancelled')
        ->and($registeredStudent->notifications()->count())->toBe(1)
        ->and($registeredStudent->notifications()->first()->data['type'])->toBe('event_cancelled')
        ->and($cancelledStudent->notifications()->count())->toBe(0);

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.events.update', $event), ['status' => 'cancelled'])
        ->assertRedirect();

    expect($registeredStudent->notifications()->count())->toBe(1);
});

test('admin can delete an event', function () {
    $admin = Admin::factory()->create();
    $event = Event::factory()->create();

    $this->actingAs($admin, 'admin')
        ->delete(route('admin.events.destroy', $event))
        ->assertRedirect();

    $this->assertDatabaseMissing('events', ['id' => $event->id]);
});

test('non-admin cannot access admin pages', function () {
    $student = Student::factory()->create();

    $this->actingAs($student, 'student')
        ->get(route('admin.dashboard'))
        ->assertForbidden();
});

test('admin can view reports with dynamic analytics', function () {
    $admin = Admin::factory()->create();
    Organization::factory()->count(2)->create(['status' => 'approved']);
    Student::factory()->count(3)->create(['department' => 'CCS']);
    Event::factory()->count(2)->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.reports'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/reports')
            ->has('summary', fn ($summary) => $summary
                ->has('total_students')
                ->has('student_profile_completion_rate')
                ->has('total_organizations')
                ->has('approved_organizations')
                ->has('pending_organizations')
                ->has('suspended_organizations')
                ->has('total_events')
                ->has('total_registrations')
                ->has('confirmed_registrations')
                ->has('waitlisted_registrations')
                ->has('cancelled_registrations')
                ->has('paid_registrations')
                ->has('total_check_ins')
                ->has('distinct_attendees')
                ->has('avg_participation_rate')
                ->has('active_orgs_rate')
                ->has('total_certificates')
                ->has('total_evaluations')
                ->has('average_rating')
            )
            ->has('eventsByStatus')
            ->has('eventsByCategory')
            ->has('registrationGrowth')
            ->has('studentsByDepartment')
            ->has('studentsByYearLevel')
            ->has('topOrganizations')
            ->has('recentEventPerformance')
        );
});

test('admin can view platform settings', function () {
    $admin = Admin::factory()->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.settings'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/settings')
            ->has('settings', fn ($settings) => $settings
                ->has('site_name')
                ->has('support_email')
                ->has('academic_year')
                ->has('semester')
                ->has('public_registration_enabled')
                ->has('event_auto_approval_enabled')
                ->has('max_registration_days')
                ->has('facebook_page_url')
                ->has('timezone')
            )
        );
});

test('admin can update platform settings', function () {
    $admin = Admin::factory()->create();

    $payload = [
        'site_name' => 'EventHub Pro',
        'support_email' => 'help@cspc.edu.ph',
        'academic_year' => '2026-2027',
        'semester' => '1st',
        'public_registration_enabled' => false,
        'event_auto_approval_enabled' => true,
        'max_registration_days' => 14,
        'facebook_page_url' => 'https://facebook.com/eventhub',
        'timezone' => 'Asia/Manila',
    ];

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.settings.update'), $payload)
        ->assertRedirect();

    $this->assertDatabaseHas('platform_settings', [
        'site_name' => 'EventHub Pro',
        'support_email' => 'help@cspc.edu.ph',
        'academic_year' => '2026-2027',
        'semester' => '1st',
        'public_registration_enabled' => false,
        'event_auto_approval_enabled' => true,
        'max_registration_days' => 14,
        'timezone' => 'Asia/Manila',
    ]);
});
