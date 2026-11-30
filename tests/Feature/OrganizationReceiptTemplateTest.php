<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\Student;
use App\Services\ReceiptService;
use App\Support\EventCollaboration;
use App\Support\OrganizationContext;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function uploadReceiptTemplate(Event $event, string $filename = 'receipt.png'): array
{
    test()->actingAs($event->organization, 'organization')->post(route('organization.events.receipt-template.update', $event), [
        'mode' => 'custom',
        'image' => UploadedFile::fake()->image($filename, 1000, 700),
        'fields' => ReceiptService::defaultFields(),
    ])->assertSessionHasNoErrors();

    return $event->fresh()->receipt_template;
}

test('organization can upload image templates and edit positioning without another upload', function (string $extension) {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    $template = uploadReceiptTemplate($event, 'receipt.'.$extension);

    expect($template['width'])->toBe(1000)->and($template['height'])->toBe(700);
    Storage::disk('public')->assertExists($template['image_path']);
    $fields = ReceiptService::defaultFields();
    $fields['student_name']['x'] = 10;
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'custom', 'fields' => $fields])->assertSessionHasNoErrors();
    expect($event->fresh()->receipt_template['fields']['student_name']['x'])->toBe(10)
        ->and($event->fresh()->receipt_template['image_path'])->toBe($template['image_path']);

    $this->get(route('organization.events.receipt-template.edit', $event))->assertOk()->assertInertia(fn ($page) => $page
        ->component('organization/receipt-template')
        ->where('template.width', 1000)
        ->where('organizationName', $organization->name)
        ->has('defaultFields', 8)
    );
})->with(['png', 'jpg', 'jpeg']);

test('template uploads reject unsupported files excessive dimensions and oversized files', function (string $kind) {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    $file = match ($kind) {
        'pdf' => UploadedFile::fake()->create('receipt.pdf', 5, 'application/pdf'),
        'svg' => UploadedFile::fake()->createWithContent('receipt.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
        'disguised' => UploadedFile::fake()->createWithContent('receipt.png', '%PDF-1.7 not an image'),
        'wrong-extension' => UploadedFile::fake()->image('receipt.pdf', 1000, 700),
        'gif' => UploadedFile::fake()->image('receipt.gif', 1000, 700),
        'webp' => UploadedFile::fake()->image('receipt.webp', 1000, 700),
        'dimensions' => UploadedFile::fake()->image('receipt.png', 6001, 10),
        'size' => UploadedFile::fake()->image('receipt.jpg')->size(5121),
    };

    $this->actingAs($organization, 'organization')->post(route('organization.events.receipt-template.update', $event), [
        'mode' => 'custom',
        'image' => $file, 'fields' => ReceiptService::defaultFields(),
    ])->assertSessionHasErrors('image');
    expect($event->fresh()->receipt_template)->toBeNull();
    expect(Storage::disk('public')->allFiles())->toBeEmpty();
})->with(['pdf', 'svg', 'disguised', 'wrong-extension', 'gif', 'webp', 'dimensions', 'size']);

test('template field settings are validated and resetting uses the default layout', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    $template = uploadReceiptTemplate($event);
    $fields = ReceiptService::defaultFields();
    $fields['student_name']['x'] = 99;
    $fields['amount']['color'] = 'red; position: fixed';
    $fields['paid_at']['y'] = 100;
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'custom', 'fields' => $fields])
        ->assertSessionHasErrors(['fields.student_name.width', 'fields.amount.color', 'fields.paid_at.y']);
    expect($event->fresh()->receipt_template)->toBe($template);
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'default'])->assertSessionHasNoErrors();
    expect($event->fresh()->receipt_template_mode)->toBe('default')
        ->and($event->fresh()->receipt_template)->toBe($template);
    Storage::disk('public')->assertExists($template['image_path']);
});

test('only organization accounts may manage receipt templates', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    $student = Student::factory()->create();
    OrganizationOfficer::factory()->withDuties(['participants'])->create(['organization_id' => $organization->id, 'student_id' => $student->id]);
    $this->actingAs($student, 'student')->withSession([OrganizationContext::SESSION_KEY => $organization->id])
        ->get(route('organization.events.receipt-template.edit', $event))->assertForbidden();
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'default'])->assertForbidden();
});

test('organizations can hide any or all receipt fields and restore their saved placement', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    uploadReceiptTemplate($event);
    $fields = ReceiptService::defaultFields();
    foreach ($fields as &$field) {
        $field['enabled'] = false;
    }
    unset($field);
    $fields['receipt_number']['x'] = 12.45;
    $fields['receipt_number']['y'] = 20.37;
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'custom', 'fields' => $fields])->assertSessionHasNoErrors();
    $saved = $event->fresh()->receipt_template['fields'];
    expect(array_column($saved, 'enabled'))->each->toBeFalse();
    $this->get(route('organization.events.receipt-template.edit', $event))->assertOk()->assertInertia(fn ($page) => $page
        ->where('template.fields.receipt_number.enabled', false)
        ->where('template.fields.receipt_number.x', 12.45)
    );
    $fields['receipt_number']['enabled'] = true;
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'custom', 'fields' => $fields])->assertSessionHasNoErrors();
    $saved = $event->fresh()->receipt_template['fields'];
    expect($saved['receipt_number'])->toBe($fields['receipt_number'])
        ->and($saved['student_name']['enabled'])->toBeFalse();
});

test('legacy template fields without visibility flags remain enabled on save', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    $fields = array_map(function (array $field): array {
        unset($field['enabled']);

        return $field;
    }, ReceiptService::defaultFields());
    $this->actingAs($organization, 'organization')->post(route('organization.events.receipt-template.update', $event), [
        'mode' => 'custom',
        'image' => UploadedFile::fake()->image('receipt.png', 1000, 700),
        'fields' => $fields,
    ])->assertSessionHasNoErrors();
    expect(array_column($event->fresh()->receipt_template['fields'], 'enabled'))->each->toBeTrue();
});

test('receipt visibility accepts form data booleans and rejects other values', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    uploadReceiptTemplate($event);
    $fields = ReceiptService::defaultFields();
    $fields['student_name']['enabled'] = '0';
    $fields['amount']['enabled'] = '1';
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'custom', 'fields' => $fields])->assertSessionHasNoErrors();
    $template = $event->fresh()->receipt_template;
    expect($template['fields']['student_name']['enabled'])->toBeFalse()
        ->and($template['fields']['amount']['enabled'])->toBeTrue();
    $fields['amount']['enabled'] = 'hidden';
    $fields['paid_at']['enabled'] = null;
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'custom', 'fields' => $fields])
        ->assertSessionHasErrors(['fields.amount.enabled', 'fields.paid_at.enabled']);
    expect($event->fresh()->receipt_template)->toBe($template);
});

test('issued receipts retain their field visibility and positions when the template changes', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    uploadReceiptTemplate($event);
    $fields = ReceiptService::defaultFields();
    $fields['organization_name']['enabled'] = false;
    $fields['paid_at']['x'] = 12.5;
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'custom', 'fields' => $fields])->assertSessionHasNoErrors();
    $this->travel(1)->seconds();
    $registration = EventRegistration::factory()->create(['event_id' => $event->id]);
    $this->patch(route('organization.registrations.payment', [$event, $registration]), ['payment_status' => 'paid'])->assertSessionHasNoErrors();
    $snapshot = $registration->fresh()->receipt_snapshot;
    $fields['organization_name']['enabled'] = true;
    $fields['paid_at']['x'] = 30;
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'custom', 'fields' => $fields])->assertSessionHasNoErrors();
    $this->get(route('organization.registrations.receipt.show', [$event, $registration]))->assertOk()->assertInertia(fn ($page) => $page
        ->where('receipt.data.template.fields.organization_name.enabled', false)
        ->where('receipt.data.template.fields.paid_at.x', 12.5)
    );
    expect($registration->fresh()->receipt_snapshot)->toBe($snapshot);
});

test('organization and student see the same immutable issued receipt after changes to the template and source data', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create(['name' => 'Receipt Issuer']);
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 200, 'title' => 'Original Event']);
    $this->travelTo(now()->startOfSecond());
    $template = uploadReceiptTemplate($event);
    $this->travel(1)->seconds();
    $student = Student::factory()->create(['name' => 'Original Payer']);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $student->id]);

    $this->patch(route('organization.registrations.payment', [$event, $registration]), ['payment_status' => 'paid'])
        ->assertSessionHasNoErrors();
    $snapshot = $registration->fresh()->receipt_snapshot;
    expect($snapshot['template']['image_path'])->toBe($template['image_path']);
    $this->travel(1)->seconds();
    uploadReceiptTemplate($event, 'updated.jpg');
    $event->update(['fee' => 0, 'title' => 'Edited Event']);
    $organization->update(['name' => 'Edited Issuer']);
    $student->update(['name' => 'Edited Payer']);

    $this->get(route('organization.events.participants', $event))->assertOk()->assertInertia(fn ($page) => $page
        ->where('participants.data.0.has_receipt', true)
    );
    $this->get(route('organization.registrations.receipt.show', [$event, $registration]))->assertOk()->assertInertia(fn ($page) => $page
        ->component('student/receipt')
        ->where('receipt.data.fee', 200)
        ->where('receipt.data.event.title', 'Original Event')
        ->where('receipt.data.event.organization.name', 'Receipt Issuer')
        ->where('payer.name', 'Original Payer')
        ->where('receipt.data.template.image_path', $template['image_path'])
        ->where('backUrl', route('organization.events.participants', $event, absolute: false))
    );
    auth('organization')->logout();
    $this->actingAs($student, 'student')->get(route('student.receipts.show', $registration))->assertOk()->assertInertia(fn ($page) => $page
        ->where('receipt.data.fee', 200)
        ->where('payer.name', 'Original Payer')
        ->where('receipt.data.template.image_path', $template['image_path'])
    );
    Storage::disk('public')->assertExists($template['image_path']);
    expect($registration->fresh()->receipt_snapshot)->toBe($snapshot);
});

test('legacy payments keep the default layout when a template was uploaded after payment', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    $registration = EventRegistration::factory()->feePaid()->create(['event_id' => $event->id, 'fee_paid_at' => now()->subDay()]);
    uploadReceiptTemplate($event);

    $this->get(route('organization.registrations.receipt.show', [$event, $registration]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('receipt.data.template', null));
});

test('payment remark updates retain the issued receipt while unpaid and waived invalidate it', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    uploadReceiptTemplate($event);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id]);
    $paymentRoute = route('organization.registrations.payment', [$event, $registration]);
    $this->patch($paymentRoute, ['payment_status' => 'paid'])->assertSessionHasNoErrors();
    $original = $registration->fresh()->receipt_snapshot;
    $this->travel(1)->seconds();
    uploadReceiptTemplate($event, 'new.jpg');
    $this->patch($paymentRoute, ['payment_status' => 'paid', 'payment_remarks' => 'Updated remarks'])->assertSessionHasNoErrors();
    expect($registration->fresh()->receipt_snapshot)->toBe($original);
    $this->patch($paymentRoute, ['payment_status' => 'unpaid'])->assertSessionHasNoErrors();
    expect($registration->fresh()->receipt_snapshot)->toBeNull();
    $this->get(route('organization.registrations.receipt.show', [$event, $registration]))->assertNotFound();
    $this->patch($paymentRoute, ['payment_status' => 'paid'])->assertSessionHasNoErrors();
    expect($registration->fresh()->receipt_snapshot['template']['image_path'])->toBe($event->fresh()->receipt_template['image_path']);
    $this->patch($paymentRoute, ['payment_status' => 'waived'])->assertSessionHasNoErrors();
    expect($registration->fresh()->receipt_snapshot)->toBeNull();
});

test('organization receipt access is scoped to managed events paid active participants and officer duty', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    $registration = EventRegistration::factory()->feePaid()->create(['event_id' => $event->id]);
    $other = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    $this->actingAs($organization, 'organization')->get(route('organization.registrations.receipt.show', [$other, $registration]))->assertNotFound();
    $this->actingAs(Organization::factory()->create(), 'organization')->get(route('organization.registrations.receipt.show', [$event, $registration]))->assertForbidden();
    auth('organization')->logout();
    $officer = Student::factory()->create();
    $membership = OrganizationOfficer::factory()->withDuties(['participants'])->create(['organization_id' => $organization->id, 'student_id' => $officer->id]);
    $this->actingAs($officer, 'student')->withSession([OrganizationContext::SESSION_KEY => $organization->id])
        ->get(route('organization.registrations.receipt.show', [$event, $registration]))->assertOk();
    $membership->update(['duties' => ['attendance']]);
    $this->get(route('organization.registrations.receipt.show', [$event, $registration]))->assertForbidden();
});

test('receipt printing rejects unpaid waived and cancelled registrations', function (string $state) {
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    $registration = EventRegistration::factory()->create([
        'event_id' => $event->id,
        'status' => $state === 'cancelled' ? 'cancelled' : 'registered',
        'payment_status' => $state,
        'fee_paid_at' => $state === 'unpaid' ? null : now(),
    ]);
    $this->actingAs($organization, 'organization')->get(route('organization.registrations.receipt.show', [$event, $registration]))->assertNotFound();
    $this->get(route('organization.events.participants', $event))->assertOk()->assertInertia(fn ($page) => $page
        ->where('participants.data.0.has_receipt', false)
    );
})->with(['unpaid', 'waived', 'cancelled']);

test('event receipt settings are independent and each payment snapshots the selected event layout', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $first = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 100]);
    $second = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 200]);
    $standard = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 300]);
    $firstTemplate = uploadReceiptTemplate($first, 'first.png');
    $secondTemplate = uploadReceiptTemplate($second, 'second.jpg');
    $this->travel(1)->seconds();
    $snapshots = [];
    foreach ([$first, $second, $standard] as $event) {
        $registration = EventRegistration::factory()->create(['event_id' => $event->id]);
        $this->patch(route('organization.registrations.payment', [$event, $registration]), ['payment_status' => 'paid'])->assertSessionHasNoErrors();
        $snapshots[] = $registration->fresh()->receipt_snapshot;
    }
    expect($snapshots[0]['template'])->toBe($firstTemplate)
        ->and($snapshots[1]['template'])->toBe($secondTemplate)
        ->and($snapshots[2]['template'])->toBeNull()
        ->and($firstTemplate['image_path'])->not->toBe($secondTemplate['image_path'])
        ->and($organization->fresh()->receipt_template)->toBeNull();

    $this->post(route('organization.events.receipt-template.update', $first), ['mode' => 'default'])->assertSessionHasNoErrors();
    expect($first->fresh()->receipt_template)->toBe($firstTemplate)
        ->and($second->fresh()->receipt_template_mode)->toBe('custom');
    $registration = EventRegistration::factory()->create(['event_id' => $first->id]);
    $this->patch(route('organization.registrations.payment', [$first, $registration]), ['payment_status' => 'paid'])->assertSessionHasNoErrors();
    expect($registration->fresh()->receipt_snapshot['template'])->toBeNull();
    $this->post(route('organization.events.receipt-template.update', $first), [
        'mode' => 'custom', 'fields' => $firstTemplate['fields'],
    ])->assertSessionHasNoErrors();
    expect($first->fresh()->receipt_template_mode)->toBe('custom')
        ->and($first->fresh()->receipt_template['image_path'])->toBe($firstTemplate['image_path']);
    $this->travel(1)->seconds();
    $restored = EventRegistration::factory()->create(['event_id' => $first->id]);
    $this->patch(route('organization.registrations.payment', [$first, $restored]), ['payment_status' => 'paid'])->assertSessionHasNoErrors();
    expect($restored->fresh()->receipt_snapshot['template']['image_path'])->toBe($firstTemplate['image_path'])
        ->and($registration->fresh()->receipt_snapshot['template'])->toBeNull();
});

test('default receipt settings need no upload and the editor identifies the event and selected mode', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id, 'title' => 'Event-specific receipt', 'fee' => 375]);
    $this->actingAs($organization, 'organization')->post(route('organization.events.receipt-template.update', $event), [
        'mode' => 'default', 'fields' => ['stale' => 'ignored'],
    ])->assertSessionHasNoErrors();
    $this->get(route('organization.events.receipt-template.edit', $event))->assertOk()->assertInertia(fn ($page) => $page
        ->where('event.data.id', $event->id)
        ->where('event.data.title', 'Event-specific receipt')
        ->where('event.data.fee', 375)
        ->where('mode', 'default')
        ->where('template', null)
        ->has('previewPaidAt')
    );
    expect($event->fresh()->receipt_template_mode)->toBe('default');
    $this->get(route('organization.receipt-template.legacy'))->assertRedirect(route('organization.events.index'));
    $this->post('/organization/receipt-template', ['mode' => 'default'])->assertStatus(405);
});

test('legacy goods settings appear as default and preserve uploaded templates', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $otherEvent = Event::factory()->create(['organization_id' => $organization->id]);
    $savedTemplate = uploadReceiptTemplate($event);
    $settings = route('organization.events.receipt-template.update', $event);

    $event->update(['receipt_template_mode' => 'goods']);
    $this->actingAs(Organization::factory()->create(), 'organization')
        ->post($settings, ['mode' => 'default'])->assertForbidden();
    $this->actingAs($organization, 'organization');
    $this->get(route('organization.events.receipt-template.edit', $event))->assertOk()
        ->assertInertia(fn ($page) => $page->where('mode', 'default'));
    $this->post($settings, ['mode' => 'goods'])->assertSessionHasErrors('mode');
    $this->post($settings, ['mode' => 'default'])->assertSessionHasNoErrors();

    expect($event->fresh()->receipt_template)->toBe($savedTemplate)
        ->and($event->fresh()->receipt_template_mode)->toBe('default')
        ->and($otherEvent->fresh()->receipt_template_mode)->toBe('default');
    Storage::disk('public')->assertExists($savedTemplate['image_path']);
    $this->post($settings, ['mode' => 'custom', 'fields' => $savedTemplate['fields']])->assertSessionHasNoErrors();
    expect($event->fresh()->receipt_template['image_path'])->toBe($savedTemplate['image_path']);
});

test('new default receipts use the EventHub layout while earlier and issued versions stay intact', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->published()->create(['organization_id' => $organization->id, 'fee' => 250]);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id]);
    $legacy = EventRegistration::factory()->feePaid()->create(['event_id' => $event->id]);
    $settings = route('organization.events.receipt-template.update', $event);
    $this->actingAs($organization, 'organization');

    $this->patch(route('organization.registrations.payment', [$event, $registration]), ['payment_status' => 'paid'])
        ->assertSessionHasNoErrors();
    $snapshot = $registration->fresh()->receipt_snapshot;
    expect($snapshot['layout'])->toBe('default')
        ->and($snapshot['layout_version'])->toBe(2);
    $this->get(route('organization.registrations.receipt.show', [$event, $legacy]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('receipt.data.layout', 'default')->where('receipt.data.layout_version', null));

    uploadReceiptTemplate($event);
    $this->patch(route('organization.registrations.payment', [$event, $registration]), ['payment_status' => 'paid', 'payment_remarks' => 'Confirmed again'])
        ->assertSessionHasNoErrors();
    expect($registration->fresh()->receipt_snapshot)->toBe($snapshot);
    $this->get(route('organization.registrations.receipt.show', [$event, $registration]))->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('receipt.data.layout', 'default')
            ->where('receipt.data.layout_version', 2)
            ->where('receipt.data.template', null)
        );

    auth('organization')->logout();
    $this->actingAs($registration->student, 'student')->get(route('student.receipts.show', $registration))->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('receipt.data.layout', 'default')
            ->where('receipt.data.layout_version', 2)
            ->where('receipt.data.fee', 250)
            ->where('receipt.data.receipt_number', $snapshot['receipt_number'])
        );
});

test('legacy goods event mode issues the new default layout for future payments', function () {
    $event = Event::factory()->published()->create(['fee' => 250, 'receipt_template_mode' => 'goods']);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id]);

    $this->actingAs($event->organization, 'organization')
        ->patch(route('organization.registrations.payment', [$event, $registration]), ['payment_status' => 'paid'])
        ->assertSessionHasNoErrors();

    expect($registration->fresh()->receipt_snapshot['layout'])->toBe('default')
        ->and($registration->fresh()->receipt_snapshot['layout_version'])->toBe(2);
});

test('previously issued goods receipts retain their saved layout', function () {
    $event = Event::factory()->published()->create(['fee' => 250, 'receipt_template_mode' => 'goods']);
    $registration = EventRegistration::factory()->feePaid()->create(['event_id' => $event->id]);
    $snapshot = app(ReceiptService::class)->snapshot($registration)->receipt_snapshot;
    $snapshot['layout'] = 'goods';
    unset($snapshot['layout_version']);
    $registration->update(['receipt_snapshot' => $snapshot]);

    $this->actingAs($event->organization, 'organization')
        ->post(route('organization.events.receipt-template.update', $event), ['mode' => 'default'])
        ->assertSessionHasNoErrors();
    $this->get(route('organization.registrations.receipt.show', [$event, $registration]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->where('receipt.data.layout', 'goods')->where('receipt.data.layout_version', null));

    expect($registration->fresh()->receipt_snapshot)->toBe($snapshot);
});

test('payment confirmation rolls back when writing the receipt fails', function () {
    $event = Event::factory()->published()->create(['fee' => 250]);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id]);
    $this->mock(ReceiptService::class)
        ->shouldReceive('snapshot')
        ->once()
        ->andThrow(new RuntimeException('Could not write receipt'));

    $this->withoutExceptionHandling()->actingAs($event->organization, 'organization');
    expect(fn () => $this->patch(route('organization.registrations.payment', [$event, $registration]), ['payment_status' => 'paid']))
        ->toThrow(RuntimeException::class, 'Could not write receipt');
    $registration->refresh();
    expect($registration->fee_paid_at)->toBeNull()
        ->and($registration->payment_status)->toBe('unpaid')
        ->and($registration->receipt_snapshot)->toBeNull();
});

test('event template management rejects unrelated organizations and follows existing collaborator access', function () {
    $owner = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $owner->id]);
    $other = Organization::factory()->create();
    $this->actingAs($other, 'organization')->get(route('organization.events.receipt-template.edit', $event))->assertForbidden();
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'default'])->assertForbidden();
    $event->collaborators()->attach($other->id, ['duties' => json_encode(EventCollaboration::all())]);
    $this->get(route('organization.events.receipt-template.edit', $event))->assertOk();
    $this->post(route('organization.events.receipt-template.update', $event), ['mode' => 'default'])->assertSessionHasNoErrors();
});

test('receipt modes require a valid choice and custom mode requires an image and valid fields', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $this->actingAs($organization, 'organization');
    $url = route('organization.events.receipt-template.update', $event);
    $this->post($url, [])->assertSessionHasErrors('mode');
    $this->post($url, ['mode' => 'organization'])->assertSessionHasErrors('mode');
    $this->post($url, ['mode' => 'goods'])->assertSessionHasErrors('mode');
    $this->post($url, ['mode' => 'custom', 'fields' => ReceiptService::defaultFields()])->assertSessionHasErrors('image');
    $this->post($url, ['mode' => 'custom', 'image' => UploadedFile::fake()->image('receipt.png')])->assertSessionHasErrors('fields');
    $this->post($url, ['mode' => 'default', 'image' => UploadedFile::fake()->create('receipt.pdf', 1, 'application/pdf')])->assertSessionHasErrors('image');
    expect($event->fresh()->receipt_template_mode)->toBe('default')
        ->and($event->fresh()->receipt_template)->toBeNull();
    expect(Storage::disk('public')->allFiles())->toBeEmpty();
});

test('receipt mode and custom template requirements are validated even when choosing the default', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $this->actingAs($organization, 'organization')->post(route('organization.events.receipt-template.update', $event), [
        'mode' => 'shared',
    ])->assertSessionHasErrors('mode');
    $this->post(route('organization.events.receipt-template.update', $event), [
        'mode' => 'custom', 'fields' => ReceiptService::defaultFields(),
    ])->assertSessionHasErrors('image');
    $this->post(route('organization.events.receipt-template.update', $event), [
        'mode' => 'custom', 'image' => UploadedFile::fake()->image('receipt.png', 100, 100),
    ])->assertSessionHasErrors('fields');
    $this->post(route('organization.events.receipt-template.update', $event), [
        'mode' => 'default', 'image' => UploadedFile::fake()->create('receipt.pdf', 2, 'application/pdf'),
    ])->assertSessionHasErrors('image');
    expect(Storage::disk('public')->allFiles())->toBeEmpty();
});

test('template migration preserves existing owned event designs and timestamps while new events use default receipts', function () {
    Storage::fake('public');
    $organization = Organization::factory()->create();
    $legacy = [
        'image_path' => 'receipt-templates/legacy.png', 'width' => 1000, 'height' => 700,
        'fields' => ReceiptService::defaultFields(), 'updated_at' => now()->subDays(3)->toIso8601String(),
    ];
    Storage::disk('public')->put($legacy['image_path'], 'existing image');
    $organization->update(['receipt_template' => $legacy]);
    $owned = Event::factory()->create(['organization_id' => $organization->id]);
    $other = Event::factory()->create();
    $other->collaborators()->attach($organization->id, ['duties' => json_encode(EventCollaboration::all())]);
    $payment = EventRegistration::factory()->feePaid()->create(['event_id' => $owned->id, 'fee_paid_at' => now()->subDay()]);
    $issued = EventRegistration::factory()->feePaid()->create(['event_id' => $owned->id, 'receipt_snapshot' => ['template' => null, 'receipt_number' => 'EH-OLD']]);
    $migration = require database_path('migrations/2026_11_16_205539_copy_organization_receipt_templates_to_events.php');
    $migration->up();
    expect($owned->fresh()->receipt_template)->toBe($legacy)
        ->and($owned->fresh()->receipt_template_mode)->toBe('custom')
        ->and($other->fresh()->receipt_template)->toBeNull()
        ->and($issued->fresh()->receipt_snapshot)->toBe(['template' => null, 'receipt_number' => 'EH-OLD']);
    expect(app(ReceiptService::class)->snapshot($payment)->receipt_snapshot['template'])->toBe($legacy);
    $created = Event::factory()->create(['organization_id' => $organization->id]);
    expect($created->fresh()->receipt_template_mode)->toBe('default')
        ->and($created->fresh()->receipt_template)->toBeNull();
    Storage::disk('public')->assertExists($legacy['image_path']);
});
