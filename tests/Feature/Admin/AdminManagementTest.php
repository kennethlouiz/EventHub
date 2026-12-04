<?php

use App\Mail\AdminEmailChangeOtpMail;
use App\Mail\AdminSecurityCodeMail;
use App\Models\Admin;
use App\Models\College;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;

test('admin can view the dashboard with platform stats', function () {
    $admin = Admin::factory()->create();
    Organization::factory()->count(2)->create();
    Student::factory()->count(3)->create();
    Event::factory()->count(4)->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.dashboard'))
        ->assertOk();
});

test('admin organizations list includes officers with student details', function () {
    $admin = Admin::factory()->create();
    $org = Organization::factory()->create();
    $student = Student::factory()->create([
        'name' => 'John Doe',
        'email' => 'john@test.com',
        'student_number' => '2023-0001',
    ]);
    OrganizationOfficer::factory()->create([
        'organization_id' => $org->id,
        'student_id' => $student->id,
        'position' => 'President',
    ]);

    $this->actingAs($admin, 'admin')
        ->get(route('admin.organizations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/organizations')
            ->has('organizations.data.0.officers', 1)
            ->where('organizations.data.0.officers.0.position', 'President')
            ->where('organizations.data.0.officers.0.student.name', 'John Doe')
            ->where('organizations.data.0.officers.0.student.email', 'john@test.com')
            ->where('organizations.data.0.officers.0.student.student_number', '2023-0001')
        );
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

test('admin event college cards count and filter by organizing affiliation', function () {
    $admin = Admin::factory()->create();
    $collegeOrganization = Organization::factory()->create(['department' => 'CEA']);
    $legacyOrganization = Organization::factory()->create(['department' => 'College of Engineering and Architecture']);
    $institutionalOrganization = Organization::factory()->institutional()->create();
    $unassignedOrganization = Organization::factory()->create(['department' => 'Unknown College']);
    College::factory()->create(['code' => 'CNEW', 'name' => 'New College']);
    $newCollegeOrganization = Organization::factory()->create(['department' => 'CNEW']);

    Event::factory()->create(['organization_id' => $collegeOrganization->id, 'title' => 'Engineering Forum']);
    Event::factory()->completed()->create(['organization_id' => $legacyOrganization->id, 'title' => 'Engineering Retrospective']);
    Event::factory()->create(['organization_id' => $institutionalOrganization->id, 'title' => 'Campus Forum']);
    Event::factory()->create(['organization_id' => $unassignedOrganization->id, 'title' => 'Other Forum']);
    Event::factory()->create(['organization_id' => $newCollegeOrganization->id, 'title' => 'New College Forum']);

    $this->actingAs($admin, 'admin')
        ->get(route('admin.events'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('departmentCounts.CEA', 2)
            ->where('departmentCounts.CNEW', 1)
            ->where('institutionalCount', 1)
            ->where('unassignedCount', 1)
            ->where('events.meta.total', 5));

    $this->get(route('admin.events', ['department' => 'CEA', 'status' => 'completed']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.department', 'CEA')
            ->where('filters.status', 'completed')
            ->where('events.meta.total', 1)
            ->where('events.data.0.title', 'Engineering Retrospective'));

    $this->get(route('admin.events', ['department' => 'institutional']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('events.meta.total', 1)
            ->where('events.data.0.title', 'Campus Forum'));

    $this->get(route('admin.events', ['department' => 'unassigned']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('events.meta.total', 1)
            ->where('events.data.0.title', 'Other Forum'));

    $this->get(route('admin.events', ['department' => 'CNEW']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('events.meta.total', 1)
            ->where('events.data.0.title', 'New College Forum'));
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
                ->has('total_check_ins')
                ->has('active_orgs_rate')
                ->has('total_evaluations')
                ->has('average_rating')
            )
            ->has('eventsByStatus')
            ->has('eventsByCategory')
            ->has('registrationGrowth', 6)
            ->where('growthFilter.range', '6m')
            ->has('studentGrowth', 6)
            ->has('registrationsByStatus', 3)
            ->has('registrationsByDepartment')
            ->has('topEvents')
            ->has('competitionOverview')
            ->has('ratingDistribution', 5)
            ->has('organizationBreakdown')
            ->where('studentsByDepartment.0.code', 'CCS')
            ->has('studentsByDepartment')
            ->has('studentsByYearLevel')
            ->has('topOrganizations')
            ->has('recentEventPerformance')
        );
});

test('admin reports count finalized cultural contests without numbered placements', function () {
    $category = CulturalEvent::factory()->create();
    CulturalEntry::query()->create([
        'cultural_event_id' => $category->id,
        'department' => 'CCS',
        'contestant_name' => 'Absent Team',
        'participation_status' => 'did_not_participate',
    ]);
    $category->update(['finalized_at' => now()]);
    CulturalEvent::factory()->create();

    $this->actingAs(Admin::factory()->create(), 'admin')
        ->get(route('admin.reports'))->assertOk()->assertInertia(fn ($page) => $page
        ->where('competitionOverview.cultural_events', 2)
        ->where('competitionOverview.finalized_cultural', 1)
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

test('admin can request email change OTP and mail is dispatched', function () {
    Mail::fake();
    $admin = Admin::factory()->create(['email' => 'oldadmin@cspc.edu.ph']);

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.settings.email'), [
            'email' => 'newadmin@cspc.edu.ph',
            'current_password' => 'password',
        ])
        ->assertRedirect()
        ->assertSessionHas('otp_sent', true)
        ->assertSessionHas('pending_email', 'newadmin@cspc.edu.ph');

    Mail::assertSent(AdminEmailChangeOtpMail::class, function ($mail) {
        return $mail->hasTo('newadmin@cspc.edu.ph');
    });
    Mail::assertSent(AdminSecurityCodeMail::class, function ($mail) {
        return $mail->hasTo('oldadmin@cspc.edu.ph') && $mail->purpose === 'Email Change';
    });

    expect($admin->fresh()->email)->toBe('oldadmin@cspc.edu.ph');
});

test('admin can verify valid OTP and email address is updated', function () {
    Mail::fake();
    $admin = Admin::factory()->create(['email' => 'oldadmin@cspc.edu.ph']);
    $oldCode = '';
    $newCode = '';

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.settings.email'), [
            'email' => 'newadmin@cspc.edu.ph',
            'current_password' => 'password',
        ])
        ->assertSessionHasNoErrors();

    Mail::assertSent(AdminSecurityCodeMail::class, function ($mail) use (&$oldCode) {
        $oldCode = $mail->otp;

        return $mail->hasTo('oldadmin@cspc.edu.ph');
    });
    Mail::assertSent(AdminEmailChangeOtpMail::class, function ($mail) use (&$newCode) {
        $newCode = $mail->otp;

        return $mail->hasTo('newadmin@cspc.edu.ph');
    });

    $this->actingAs($admin, 'admin')
        ->post(route('admin.settings.email.verify'), [
            'current_email_code' => $oldCode,
            'new_email_code' => $newCode,
        ])
        ->assertRedirect()
        ->assertSessionMissing('pending_admin_email_change');

    expect($admin->fresh()->email)->toBe('newadmin@cspc.edu.ph')
        ->and($admin->fresh()->email_verified_at)->not->toBeNull();
});

test('admin email OTP verification rejects invalid code', function () {
    $admin = Admin::factory()->create(['email' => 'oldadmin@cspc.edu.ph']);

    $this->actingAs($admin, 'admin')
        ->withSession([
            'pending_admin_email_change' => [
                'admin_id' => $admin->id,
                'current_email' => $admin->email,
                'password_fingerprint' => hash('sha256', $admin->password),
                'email' => 'newadmin@cspc.edu.ph',
                'current_email_otp' => Hash::make('654321'),
                'new_email_otp' => Hash::make('123456'),
                'attempts' => 0,
                'expires_at' => now()->addMinutes(10)->timestamp,
                'last_sent_at' => now()->timestamp,
            ],
        ])
        ->post(route('admin.settings.email.verify'), [
            'current_email_code' => '000000',
            'new_email_code' => '123456',
        ])
        ->assertSessionHasErrors('current_email_code');

    expect($admin->fresh()->email)->toBe('oldadmin@cspc.edu.ph');
});

test('admin email change requires the current password before sending codes', function () {
    Mail::fake();
    $admin = Admin::factory()->create(['email' => 'oldadmin@cspc.edu.ph']);

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.settings.email'), [
            'email' => 'newadmin@cspc.edu.ph',
            'current_password' => 'incorrect',
        ])
        ->assertSessionHasErrors('current_password')
        ->assertSessionMissing('pending_admin_email_change');

    Mail::assertNothingSent();
});

test('administrator security code email renders its code and purpose', function () {
    $message = new AdminSecurityCodeMail('123456', 'Password Change', 'Alex');

    expect($message->render())->toContain('123456', 'Password Change', 'Alex');
});

test('admin email change codes expire and lock after five wrong attempts', function () {
    $admin = Admin::factory()->create(['email' => 'oldadmin@cspc.edu.ph']);
    $pending = [
        'admin_id' => $admin->id,
        'current_email' => $admin->email,
        'password_fingerprint' => hash('sha256', $admin->password),
        'email' => 'newadmin@cspc.edu.ph',
        'current_email_otp' => Hash::make('654321'),
        'new_email_otp' => Hash::make('123456'),
        'attempts' => 0,
        'expires_at' => now()->addMinutes(10)->timestamp,
        'last_sent_at' => now()->timestamp,
    ];

    $this->actingAs($admin, 'admin')->withSession(['pending_admin_email_change' => $pending]);

    foreach (range(1, 5) as $attempt) {
        $response = $this->post(route('admin.settings.email.verify'), [
            'current_email_code' => '000000',
            'new_email_code' => '123456',
        ])->assertSessionHasErrors('current_email_code');
    }

    $response->assertSessionMissing('pending_admin_email_change');
    $this->post(route('admin.settings.email.verify'), [
        'current_email_code' => '654321',
        'new_email_code' => '123456',
    ])->assertSessionHasErrors('current_email_code');
    expect($admin->fresh()->email)->toBe('oldadmin@cspc.edu.ph');

    $pending['expires_at'] = now()->subSecond()->timestamp;
    $this->withSession(['pending_admin_email_change' => $pending])
        ->post(route('admin.settings.email.verify'), [
            'current_email_code' => '654321',
            'new_email_code' => '123456',
        ])
        ->assertSessionHasErrors('current_email_code')
        ->assertSessionMissing('pending_admin_email_change');
});

test('admin can update password in settings', function () {
    Mail::fake();
    $admin = Admin::factory()->create([
        'password' => bcrypt('old-secure-password'),
    ]);
    $code = '';

    $this->actingAs($admin, 'admin')
        ->post(route('admin.settings.password.code'), ['current_password' => 'old-secure-password'])
        ->assertSessionHasNoErrors();

    Mail::assertSent(AdminSecurityCodeMail::class, function ($mail) use (&$code, $admin) {
        $code = $mail->otp;

        return $mail->hasTo($admin->email) && $mail->purpose === 'Password Change';
    });

    $this->actingAs($admin, 'admin')
        ->put(route('admin.settings.password'), [
            'current_password' => 'old-secure-password',
            'password' => 'new-secure-password-123',
            'password_confirmation' => 'new-secure-password-123',
            'security_code' => $code,
        ])
        ->assertRedirect(route('login'));

    expect(Hash::check('new-secure-password-123', $admin->fresh()->password))->toBeTrue()
        ->and(auth('admin')->check())->toBeFalse();
});

test('admin password change requires a valid emailed code', function () {
    Mail::fake();
    $admin = Admin::factory()->create(['password' => bcrypt('old-secure-password')]);

    $this->actingAs($admin, 'admin')
        ->put(route('admin.settings.password'), [
            'current_password' => 'old-secure-password',
            'password' => 'new-secure-password-123',
            'password_confirmation' => 'new-secure-password-123',
            'security_code' => '123456',
        ])
        ->assertSessionHasErrors('security_code');

    $this->post(route('admin.settings.password.code'), ['current_password' => 'incorrect'])
        ->assertSessionHasErrors('current_password');
    Mail::assertNothingSent();

    $this->post(route('admin.settings.password.code'), ['current_password' => 'old-secure-password'])
        ->assertSessionHasNoErrors();

    $this->put(route('admin.settings.password'), [
        'current_password' => 'old-secure-password',
        'password' => 'new-secure-password-123',
        'password_confirmation' => 'new-secure-password-123',
        'security_code' => '000000',
    ])->assertSessionHasErrors('security_code');

    expect(Hash::check('old-secure-password', $admin->fresh()->password))->toBeTrue();
});

test('admin can toggle organization suspension', function () {
    $admin = Admin::factory()->create();
    $org = Organization::factory()->create([
        'status' => 'approved',
        'suspended_at' => null,
    ]);

    // Suspend
    $this->actingAs($admin, 'admin')
        ->patch(route('admin.organizations.toggle-suspension', $org))
        ->assertRedirect();

    expect($org->fresh()->isSuspended())->toBeTrue();

    // Reactivate
    $this->actingAs($admin, 'admin')
        ->patch(route('admin.organizations.toggle-suspension', $org))
        ->assertRedirect();

    expect($org->fresh()->isSuspended())->toBeFalse();
});

test('admin reports growth filter supports presets and custom ranges', function () {
    $admin = Admin::factory()->create();
    $student = Student::factory()->create(['department' => 'College of Computer Studies (CCS)']);
    $event = Event::factory()->create();
    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
        'registered_at' => now()->subMonths(8),
    ]);

    $this->actingAs($admin, 'admin')
        ->get(route('admin.reports', ['growth_range' => '12m']))
        ->assertInertia(fn ($page) => $page
            ->has('registrationGrowth', 12)
            ->where('registrationGrowth.3.total', 1)
            ->where('registrationsByDepartment.0.code', 'CCS')
        );

    $this->actingAs($admin, 'admin')
        ->get(route('admin.reports', ['growth_range' => '3m']))
        ->assertInertia(fn ($page) => $page
            ->has('registrationGrowth', 3)
            ->where('growthFilter.label', 'Last 3 Months')
        );

    $this->actingAs($admin, 'admin')
        ->get(route('admin.reports', ['growth_range' => 'custom', 'growth_from' => now()->subMonths(9)->toDateString(), 'growth_to' => now()->subMonths(7)->toDateString()]))
        ->assertInertia(fn ($page) => $page->has('registrationGrowth', 3));

    $this->actingAs($admin, 'admin')
        ->get(route('admin.reports', ['growth_range' => 'forever']))
        ->assertSessionHasErrors('growth_range');

    $this->actingAs($admin, 'admin')
        ->get(route('admin.reports', ['growth_range' => '12m', 'growth_status' => 'confirmed']))
        ->assertInertia(fn ($page) => $page->where('growthFilter.status', 'confirmed'));
});

test('admin can export the reports pdf', function () {
    $admin = Admin::factory()->create();
    Student::factory()->create(['department' => 'CCS']);

    $this->actingAs($admin, 'admin')
        ->get(route('admin.reports.export.pdf', ['growth_range' => '3m']))
        ->assertOk()
        ->assertHeader('content-type', 'application/pdf');
});
