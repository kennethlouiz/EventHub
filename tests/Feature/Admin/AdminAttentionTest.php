<?php

use App\Events\AdminOverviewUpdated;
use App\Models\Admin;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\OrganizationUpdateRequest;
use App\Models\Student;
use App\Notifications\EventStartedNotification;
use App\Support\AdminAttention;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Contracts\Broadcasting\ShouldRescue;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event as Events;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

test('admin attention counts match unfiltered pending review predicates', function () {
    $admin = Admin::factory()->create();
    $organization = Organization::factory()->create();
    Organization::factory()->pending()->create();
    Organization::factory()->pending()->incompleteProfile()->unverified()->create(['suspended_at' => now()]);
    Organization::factory()->create(['status' => 'rejected']);
    Event::factory()->count(2)->create([
        'organization_id' => $organization->id, 'verification_status' => 'pending', 'archived_at' => now(),
    ]);
    Event::factory()->create(['organization_id' => $organization->id]);
    Event::factory()->create(['organization_id' => $organization->id, 'verification_status' => 'returned']);
    OrganizationUpdateRequest::factory()->create(['organization_id' => $organization->id]);

    expect(app(AdminAttention::class)->counts())->toBe(['pendingEvents' => 2, 'pendingOrganizations' => 2]);

    $response = $this->actingAs($admin, 'admin')
        ->getJson(route('admin.attention', ['search' => 'missing', 'department' => 'CAS', 'status' => 'approved']))
        ->assertOk()->assertExactJson(['pendingEvents' => 2, 'pendingOrganizations' => 2]);
    expect($response->headers->get('Cache-Control'))->toContain('no-store');

    $this->get(route('admin.organizations'))->assertInertia(fn (Assert $page) => $page
        ->where('stats.pending', 2)
        ->loadDeferredProps(fn (Assert $reload) => $reload
            ->where('adminAttention.pendingEvents', 2)
            ->where('adminAttention.pendingOrganizations', 2)));
});

test('admin attention endpoint rejects guests and other guards', function (string $guard) {
    if ($guard === 'guest') {
        $this->get(route('admin.attention'))->assertRedirect(route('login'));

        return;
    }

    $user = $guard === 'student' ? Student::factory()->create() : Organization::factory()->create();
    $this->actingAs($user, $guard)->getJson(route('admin.attention'))->assertForbidden();
    $this->get(route('home'))->assertInertia(fn (Assert $page) => $page->where('adminAttention', null));
})->with(['guest', 'student', 'organization']);

test('admin overview broadcasts only a private refresh marker', function () {
    $event = new AdminOverviewUpdated;

    expect($event)->toBeInstanceOf(ShouldBroadcastNow::class)
        ->toBeInstanceOf(ShouldDispatchAfterCommit::class)
        ->toBeInstanceOf(ShouldRescue::class)
        ->and($event->broadcastOn()[0]->name)->toBe('private-admin.overview')
        ->and($event->broadcastAs())->toBe('AdminOverviewUpdated')
        ->and($event->broadcastWith())->toBe(['refresh' => true]);
});

test('admin overview channel is restricted to the admin guard', function (string $guard) {
    $user = match ($guard) {
        'admin' => Admin::factory()->create(),
        'organization' => Organization::factory()->create(),
        default => Student::factory()->create(),
    };
    config([
        'broadcasting.default' => 'reverb',
        'broadcasting.connections.reverb.key' => 'test-key',
        'broadcasting.connections.reverb.secret' => 'test-secret',
        'broadcasting.connections.reverb.app_id' => 'test-app',
    ]);
    Broadcast::purge();
    require base_path('routes/channels.php');

    $response = $this->actingAs($user, $guard === 'impostor' ? 'admin' : $guard)->postJson('/broadcasting/auth', [
        'socket_id' => '123.456', 'channel_name' => 'private-admin.overview',
    ]);
    if ($guard === 'admin') {
        $response->assertOk()->assertJsonStructure(['auth']);
    } else {
        $response->assertForbidden();
    }
})->with(['admin', 'organization', 'student', 'impostor']);

test('admin overview channel rejects unauthenticated subscriptions', function () {
    $this->postJson('/broadcasting/auth', [
        'socket_id' => '123.456', 'channel_name' => 'private-admin.overview',
    ])->assertRedirect(route('login'));
});

test('admin overview model invalidations wait for commit and are discarded on rollback', function () {
    $organization = Organization::factory()->create();
    Broadcast::spy();

    DB::beginTransaction();
    $organization->update(['status' => 'pending']);
    Broadcast::shouldNotHaveReceived('queue');
    DB::rollBack();
    Broadcast::shouldNotHaveReceived('queue');

    DB::transaction(function () use ($organization): void {
        $organization->refresh()->update(['status' => 'pending']);
        Broadcast::shouldNotHaveReceived('queue');
    });
    Broadcast::shouldHaveReceived('queue')->once()->withArgs(fn ($event): bool => $event instanceof AdminOverviewUpdated);
    expect(app(AdminAttention::class)->counts()['pendingOrganizations'])->toBe(1);
});

test('organization profile status suspension and deletion invalidate admin overview', function () {
    Events::fake([AdminOverviewUpdated::class]);
    $organization = Organization::factory()->create();
    $organization->update(['name' => 'Renamed organization']);
    $organization->update(['status' => 'pending']);
    $organization->update(['suspended_at' => now()]);
    $organization->delete();

    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 5);
});

test('organization credentials no-op saves and attention reads do not create refresh loops', function () {
    $organization = Organization::factory()->create();
    $admin = Admin::factory()->create();
    Events::fake([AdminOverviewUpdated::class]);

    $organization->save();
    $organization->update(['password' => 'A different test password']);
    $organization->forceFill(['remember_token' => 'replacement'])->save();
    $this->actingAs($admin, 'admin')->getJson(route('admin.attention'))->assertOk();
    $this->getJson(route('admin.attention'))->assertOk();

    Events::assertNotDispatched(AdminOverviewUpdated::class);
});

test('organization update requests and officer changes invalidate admin overview', function (string $kind) {
    $organization = Organization::factory()->create();
    $student = Student::factory()->create();
    Events::fake([AdminOverviewUpdated::class]);

    if ($kind === 'request') {
        $record = OrganizationUpdateRequest::factory()->create(['organization_id' => $organization->id]);
        $record->update(['status' => OrganizationUpdateRequest::STATUS_CANCELLED]);
    } else {
        $record = OrganizationOfficer::factory()->create(['organization_id' => $organization->id, 'student_id' => $student->id]);
        $record->update(['position' => 'Treasurer']);
    }
    $record->delete();

    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 3);
})->with(['request', 'officer']);

test('event writes invalidate admin overview without audit-only refreshes', function () {
    $organization = Organization::factory()->create();
    Events::fake([AdminOverviewUpdated::class]);

    $event = Event::factory()->create(['organization_id' => $organization->id, 'is_featured' => false]);
    $event->update(['verification_status' => 'pending']);
    $event->update(['is_featured' => true]);
    $event->save();
    $event->forceFill(['last_actor_name' => 'Recorder', 'last_acted_at' => now()])->save();
    $event->delete();

    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 4);
});

test('changed event day windows invalidate even when the event attributes are unchanged', function () {
    $date = now()->addWeek()->toDateString();
    $event = Event::factory()->create([
        'schedule_mode' => 'specific_days',
        'schedule_days' => [['date' => $date, 'start_time' => '09:00', 'end_time' => '12:00']],
    ]);
    Events::fake([AdminOverviewUpdated::class]);

    $days = [['date' => $date, 'start_time' => '10:00', 'end_time' => '12:00']];
    $event->update(['schedule_days' => $days]);
    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 1);
    $event->update(['schedule_days' => $days]);
    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 1);
});

test('admin approval clears pending counts and organization self deletion invalidates remaining rows', function () {
    $admin = Admin::factory()->create();
    $organization = Organization::factory()->pending()->create();
    Mail::fake();
    Events::fake([AdminOverviewUpdated::class]);

    $this->actingAs($admin, 'admin')->patch(route('admin.organizations.update', $organization), ['status' => 'approved'])
        ->assertSessionHasNoErrors();
    $this->getJson(route('admin.attention'))->assertExactJson(['pendingEvents' => 0, 'pendingOrganizations' => 0]);
    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 1);

    auth('admin')->logout();
    $this->actingAs($organization, 'organization')->delete(route('profile.destroy'), ['password' => 'password'])
        ->assertSessionHasNoErrors()->assertRedirect('/');
    $this->assertModelMissing($organization);
    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 2);
});

test('registration totals invalidate on create delete and event reassignment only', function () {
    $event = Event::factory()->create();
    $otherEvent = Event::factory()->create();
    $student = Student::factory()->create();
    Events::fake([AdminOverviewUpdated::class]);

    $registration = EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $student->id]);
    $registration->update(['status' => 'cancelled', 'payment_status' => 'waived']);
    $registration->update(['event_id' => $otherEvent->id]);
    $registration->delete();

    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 3);
});

test('successful organization OTP verification invalidates but an invalid code does not', function () {
    $pending = [
        'name' => 'New campus organization', 'email' => 'new-organization@cspc.edu.ph',
        'affiliation_type' => Organization::AFFILIATION_INSTITUTIONAL,
        'password' => 'A test password only', 'otp' => Hash::make('123456'),
        'expires_at' => now()->addMinutes(10)->timestamp,
    ];
    Events::fake([AdminOverviewUpdated::class]);
    $this->withSession(['pending_org_registration' => $pending])
        ->post(route('register.organization.verify-otp'), ['email' => $pending['email'], 'code' => '000000'])
        ->assertSessionHasErrors('code');
    Events::assertNotDispatched(AdminOverviewUpdated::class);

    $this->post(route('register.organization.verify-otp'), ['email' => $pending['email'], 'code' => '123456'])
        ->assertRedirect(route('organization.pending'));
    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 1);
    expect(app(AdminAttention::class)->counts()['pendingOrganizations'])->toBe(1);
});

test('lifecycle bulk transitions invalidate once and preserve once-only start notifications', function () {
    $starting = Event::factory()->create([
        'start_datetime' => now()->subHour(), 'end_datetime' => now()->addHour(),
    ]);
    $ending = Event::factory()->create([
        'start_datetime' => now()->subDays(2), 'end_datetime' => now()->subDay(),
    ]);
    $registration = EventRegistration::factory()->create(['event_id' => $starting->id]);
    Notification::fake();
    Events::fake([AdminOverviewUpdated::class]);

    Event::syncLifecycleStatuses();
    expect($starting->fresh()->status)->toBe('ongoing')->and($ending->fresh()->status)->toBe('completed');
    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 1);
    Notification::assertSentToTimes($registration->student, EventStartedNotification::class, 1);

    Event::syncLifecycleStatuses();
    Events::assertDispatchedTimes(AdminOverviewUpdated::class, 1);
    Notification::assertSentToTimes($registration->student, EventStartedNotification::class, 1);
});
