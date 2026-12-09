<?php

use App\Mail\EventVerificationDecidedMail;
use App\Mail\EventVerificationSubmittedMail;
use App\Models\Admin;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function verificationPayload(array $overrides = []): array
{
    return array_replace([
        'title' => 'Campus Seminar',
        'category' => 'seminar',
        'venue' => 'CSPC Library',
        'start_datetime' => now()->addWeeks(3)->setTime(9, 0)->format('Y-m-d H:i:s'),
        'end_datetime' => now()->addWeeks(3)->setTime(12, 0)->format('Y-m-d H:i:s'),
        'is_featured' => '0',
        'attendance_required' => '0',
        'is_published' => '0',
    ], $overrides);
}

beforeEach(function () {
    Storage::fake('private');
    Mail::fake();
    $this->organization = Organization::factory()->create();
    $this->actingAs($this->organization, 'organization');
});

test('a draft saves without a proposal and does not occupy the venue', function () {
    $this->post(route('organization.events.store'), verificationPayload())
        ->assertRedirect(route('organization.events.index'));

    $event = Event::where('title', 'Campus Seminar')->firstOrFail();
    expect($event->status)->toBe('draft')
        ->and($event->verification_status)->toBe('not_submitted')
        ->and($event->proposal_path)->toBeNull();

    $verified = Event::factory()->create([
        'organization_id' => $this->organization->id,
        'status' => 'published',
        'venue' => 'CSPC Library',
        'start_datetime' => $event->start_datetime,
        'end_datetime' => $event->end_datetime,
    ]);

    expect($verified->exists)->toBeTrue();
});

test('submitting without a pdf fails', function () {
    $this->post(route('organization.events.store'), verificationPayload([
        'submit_for_verification' => '1',
    ]))->assertSessionHasErrors('proposal');
});

test('submitting a pdf sets pending and does not publish', function () {
    Admin::factory()->create(['email' => 'admin@eventhub.test']);

    $this->post(route('organization.events.store'), verificationPayload([
        'submit_for_verification' => '1',
        'proposal' => UploadedFile::fake()->create('proposal.pdf', 100, 'application/pdf'),
    ]))->assertRedirect(route('organization.events.index'));

    $event = Event::where('title', 'Campus Seminar')->firstOrFail();
    expect($event->status)->toBe('draft')
        ->and($event->verification_status)->toBe('pending')
        ->and($event->proposal_path)->not->toBeNull()
        ->and($event->verificationReviews()->where('action', 'submitted')->exists())->toBeTrue();

    Mail::assertSent(EventVerificationSubmittedMail::class);
});

test('an organization cannot verify its own event', function () {
    $event = Event::factory()->create([
        'organization_id' => $this->organization->id,
        'status' => 'draft',
        'verification_status' => 'pending',
        'proposal_path' => 'event-proposals/proposal.pdf',
    ]);

    $this->post(route('admin.events.verifications.decide', $event), [
        'action' => 'verified',
    ])->assertForbidden();
});

test('an admin can verify reject or return a pending event', function () {
    $admin = Admin::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $this->organization->id,
        'status' => 'draft',
        'verification_status' => 'pending',
        'proposal_path' => 'event-proposals/proposal.pdf',
    ]);

    $this->actingAs($admin, 'admin')
        ->post(route('admin.events.verifications.decide', $event), ['action' => 'verified'])
        ->assertSessionHasNoErrors();
    expect($event->fresh()->verification_status)->toBe('verified')
        ->and($event->fresh()->status)->toBe('published');
    Mail::assertSent(EventVerificationDecidedMail::class);

    $event->refresh()->update(['verification_status' => 'pending']);
    $this->actingAs($admin, 'admin')
        ->post(route('admin.events.verifications.decide', $event), ['action' => 'returned'])
        ->assertSessionHasErrors('remarks');

    $this->actingAs($admin, 'admin')
        ->post(route('admin.events.verifications.decide', $event), [
            'action' => 'returned',
            'remarks' => 'Update the venue section.',
        ])->assertSessionHasNoErrors();
    expect($event->fresh()->verification_status)->toBe('for_revision');

    $event->refresh()->update(['verification_status' => 'pending']);
    $this->actingAs($admin, 'admin')
        ->post(route('admin.events.verifications.decide', $event), [
            'action' => 'rejected',
            'remarks' => 'This proposal was not approved.',
        ])->assertSessionHasNoErrors();
    expect($event->fresh()->verification_status)->toBe('rejected');
});

test('publish and admin published status fail until the event is verified', function () {
    $event = Event::factory()->create([
        'organization_id' => $this->organization->id,
        'status' => 'draft',
        'verification_status' => 'not_submitted',
    ]);

    $this->put(route('organization.events.update', $event), verificationPayload([
        'title' => $event->title,
        'category' => $event->category,
        'venue' => $event->venue,
        'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
        'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
        'is_published' => '1',
    ]))->assertSessionHasErrors('is_published');

    $admin = Admin::factory()->create();
    $this->actingAs($admin, 'admin')
        ->patch(route('admin.events.update', $event), ['status' => 'published'])
        ->assertSessionHasErrors('status');
});

test('venue conflict is enforced when verifying and when publishing', function () {
    Event::factory()->create([
        'status' => 'published',
        'venue' => 'CSPC Library',
        'start_datetime' => now()->addWeeks(4)->setTime(9, 0),
        'end_datetime' => now()->addWeeks(4)->setTime(12, 0),
    ]);

    $pending = Event::factory()->create([
        'organization_id' => $this->organization->id,
        'status' => 'draft',
        'verification_status' => 'pending',
        'proposal_path' => 'event-proposals/proposal.pdf',
        'venue' => 'CSPC Library',
        'start_datetime' => now()->addWeeks(4)->setTime(9, 0),
        'end_datetime' => now()->addWeeks(4)->setTime(12, 0),
    ]);

    $this->put(route('organization.events.update', $pending), verificationPayload([
        'title' => $pending->title,
        'venue' => 'CSPC Library',
        'start_datetime' => $pending->start_datetime->format('Y-m-d H:i:s'),
        'end_datetime' => $pending->end_datetime->format('Y-m-d H:i:s'),
    ]))->assertSessionDoesntHaveErrors('venue');

    $admin = Admin::factory()->create();
    $this->actingAs($admin, 'admin')
        ->post(route('admin.events.verifications.decide', $pending), ['action' => 'verified'])
        ->assertSessionHasErrors('venue');

    $pending->update(['verification_status' => 'verified']);
    $this->actingAs($this->organization, 'organization')
        ->put(route('organization.events.update', $pending), verificationPayload([
            'title' => $pending->title,
            'category' => $pending->category,
            'venue' => 'CSPC Library',
            'start_datetime' => $pending->start_datetime->format('Y-m-d H:i:s'),
            'end_datetime' => $pending->end_datetime->format('Y-m-d H:i:s'),
            'is_published' => '1',
        ]))->assertSessionHasErrors();
});

test('a material edit of a verified published event returns it to draft', function () {
    $event = Event::factory()->create([
        'organization_id' => $this->organization->id,
        'status' => 'published',
        'verification_status' => 'verified',
        'venue' => 'CSPC Library',
    ]);

    $this->put(route('organization.events.update', $event), verificationPayload([
        'title' => $event->title,
        'category' => $event->category,
        'venue' => 'CSPC Auditorium',
        'start_datetime' => $event->start_datetime->format('Y-m-d H:i:s'),
        'end_datetime' => $event->end_datetime->format('Y-m-d H:i:s'),
    ]))->assertRedirect();

    expect($event->fresh()->status)->toBe('draft')
        ->and($event->fresh()->verification_status)->toBe('not_submitted');
});

test('proposal download is forbidden for another organization and for a student', function () {
    $event = Event::factory()->create([
        'organization_id' => $this->organization->id,
        'proposal_path' => 'event-proposals/proposal.pdf',
    ]);
    Storage::disk('private')->put($event->proposal_path, 'pdf');

    $this->actingAs(Organization::factory()->create(), 'organization')
        ->get(route('organization.events.proposal', $event))
        ->assertForbidden();

    $this->actingAs(Student::factory()->create(), 'student')
        ->get(route('organization.events.proposal', $event))
        ->assertForbidden();
});

test('admin events page lists pending proposals and shares the sidebar count', function () {
    $admin = Admin::factory()->create();
    Event::factory()->create([
        'organization_id' => $this->organization->id,
        'title' => 'Waiting Proposal',
        'status' => 'draft',
        'verification_status' => 'pending',
    ]);
    Event::factory()->create([
        'organization_id' => $this->organization->id,
        'title' => 'Already Verified',
        'status' => 'published',
    ]);

    $this->actingAs($admin, 'admin')
        ->get(route('admin.events'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.pending', 1)
            ->loadDeferredProps(fn (Assert $reload) => $reload
                ->where('adminAttention.pendingEvents', 1)));

    $this->get(route('admin.events', ['verification' => 'pending']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.verification', 'pending')
            ->where('events.meta.total', 1)
            ->where('events.data.0.title', 'Waiting Proposal'));

    $this->get(route('admin.events.verifications.index'))
        ->assertRedirect(route('admin.events', ['verification' => 'pending']));
});

test('admin review page exposes the event inside the resource wrapper', function () {
    $admin = Admin::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $this->organization->id,
        'title' => 'Waiting Proposal',
        'status' => 'draft',
        'verification_status' => 'pending',
        'proposal_path' => 'event-proposals/proposal.pdf',
    ]);

    $this->actingAs($admin, 'admin')
        ->get(route('admin.events.verifications.show', $event))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/events/verification-show')
            ->where('event.data.id', $event->id)
            ->where('event.data.title', 'Waiting Proposal')
            ->where('event.data.verification_status', 'pending')
            ->where('event.data.has_proposal', true)
            ->has('reviews', 0));
});

test('admin cannot update or delete an event that is waiting for review', function () {
    $admin = Admin::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $this->organization->id,
        'status' => 'draft',
        'verification_status' => 'pending',
        'is_featured' => false,
    ]);

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.events.update', $event), ['is_featured' => true])
        ->assertSessionHasErrors('event');

    $this->delete(route('admin.events.destroy', $event))
        ->assertSessionHasErrors('event');

    expect(Event::query()->whereKey($event->id)->exists())->toBeTrue()
        ->and($event->fresh()->is_featured)->toBeFalse();
});

test('proposal pdfs up to twenty megabytes upload and larger files fail', function () {
    $this->post(route('organization.events.store'), verificationPayload([
        'title' => 'Large Proposal',
        'submit_for_verification' => '1',
        'proposal' => UploadedFile::fake()->create('proposal.pdf', 10240, 'application/pdf'),
    ]))->assertSessionDoesntHaveErrors('proposal');

    expect(Event::where('title', 'Large Proposal')->value('verification_status'))->toBe('pending');

    $this->post(route('organization.events.store'), verificationPayload([
        'title' => 'Oversized Proposal',
        'submit_for_verification' => '1',
        'proposal' => UploadedFile::fake()->create('proposal.pdf', 20481, 'application/pdf'),
    ]))->assertSessionHasErrors('proposal');

    expect(Event::where('title', 'Oversized Proposal')->exists())->toBeFalse();
});

test('admin can preview the proposal inline or download it', function () {
    $admin = Admin::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $this->organization->id,
        'status' => 'draft',
        'verification_status' => 'pending',
        'proposal_path' => 'event-proposals/proposal.pdf',
    ]);
    Storage::disk('private')->put($event->proposal_path, '%PDF-1.4 test');

    $inline = $this->actingAs($admin, 'admin')
        ->get(route('admin.events.proposal', ['event' => $event, 'inline' => 1]))
        ->assertOk();
    expect($inline->headers->get('Content-Disposition'))->toContain('inline')
        ->and($inline->headers->get('Content-Type'))->toContain('application/pdf')
        ->and($inline->headers->get('Content-Security-Policy'))->toContain("object-src 'self'");

    $download = $this->get(route('admin.events.proposal', $event))->assertOk();
    expect($download->headers->get('Content-Disposition'))->toContain('attachment');

    $this->actingAs(Organization::factory()->create(), 'organization')
        ->get(route('organization.events.proposal', $event))
        ->assertForbidden();
});

test('admin events search matches the venue', function () {
    $admin = Admin::factory()->create();
    Event::factory()->create([
        'organization_id' => $this->organization->id,
        'title' => 'Gym Event',
        'venue' => 'CSPC Gymnasium',
    ]);
    Event::factory()->create([
        'organization_id' => $this->organization->id,
        'title' => 'Library Event',
        'venue' => 'CSPC Library',
    ]);

    $this->actingAs($admin, 'admin')
        ->get(route('admin.events', ['search' => 'Gymnasium']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('events.meta.total', 1)
            ->where('events.data.0.title', 'Gym Event')
            ->where('events.data.0.venue', 'CSPC Gymnasium'));
});
