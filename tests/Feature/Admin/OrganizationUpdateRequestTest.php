<?php

use App\Mail\OrganizationUpdateRequestResolvedMail;
use App\Models\Admin;
use App\Models\Organization;
use App\Models\OrganizationUpdateRequest;
use Illuminate\Support\Facades\Mail;

test('admin can view pending organization update requests on organizations page', function () {
    $admin = Admin::factory()->create();
    $organization = Organization::factory()->create(['name' => 'Original Club']);

    $updateRequest = OrganizationUpdateRequest::factory()->create([
        'organization_id' => $organization->id,
        'name' => 'New Club Name',
        'status' => 'pending',
    ]);

    $this->actingAs($admin, 'admin')
        ->get(route('admin.organizations'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/organizations')
            ->has('pendingUpdateRequests', 1)
            ->where('pendingUpdateRequests.0.requested_name', 'New Club Name')
        );
});

test('admin can approve an organization update request', function () {
    Mail::fake();

    $admin = Admin::factory()->create();
    $organization = Organization::factory()->create([
        'name' => 'Old Club Name',
        'acronym' => 'OCN',
        'affiliation_type' => 'college',
        'department' => 'CCS',
    ]);

    $updateRequest = OrganizationUpdateRequest::factory()->create([
        'organization_id' => $organization->id,
        'name' => 'Approved Club Name',
        'acronym' => 'ACN',
        'affiliation_type' => 'institutional',
        'department' => null,
        'status' => 'pending',
    ]);

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.organizations.update-requests.approve', $updateRequest))
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $organization->refresh();
    $updateRequest->refresh();

    // Verify organization details updated
    expect($organization->name)->toBe('Approved Club Name');
    expect($organization->acronym)->toBe('ACN');
    expect($organization->affiliation_type)->toBe('institutional');
    expect($organization->department)->toBeNull();

    // Verify request marked approved
    expect($updateRequest->status)->toBe('approved');
    expect($updateRequest->reviewed_by)->toBe($admin->id);
    expect($updateRequest->reviewed_at)->not->toBeNull();

    // Verify email sent
    Mail::assertSent(OrganizationUpdateRequestResolvedMail::class, function ($mail) use ($organization) {
        return $mail->hasTo($organization->email) && $mail->status === 'approved';
    });
});

test('admin can reject an organization update request with notes', function () {
    Mail::fake();

    $admin = Admin::factory()->create();
    $organization = Organization::factory()->create([
        'name' => 'Original Name',
        'acronym' => 'ON',
    ]);

    $updateRequest = OrganizationUpdateRequest::factory()->create([
        'organization_id' => $organization->id,
        'name' => 'Rejected Name',
        'acronym' => 'RN',
        'status' => 'pending',
    ]);

    $this->actingAs($admin, 'admin')
        ->patch(route('admin.organizations.update-requests.reject', $updateRequest), [
            'admin_notes' => 'Please provide accreditation papers.',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $organization->refresh();
    $updateRequest->refresh();

    // Organization details must NOT change
    expect($organization->name)->toBe('Original Name');
    expect($organization->acronym)->toBe('ON');

    // Request is rejected with notes
    expect($updateRequest->status)->toBe('rejected');
    expect($updateRequest->admin_notes)->toBe('Please provide accreditation papers.');
    expect($updateRequest->reviewed_by)->toBe($admin->id);

    // Verify rejection email sent
    Mail::assertSent(OrganizationUpdateRequestResolvedMail::class, function ($mail) use ($organization) {
        return $mail->hasTo($organization->email)
            && $mail->status === 'rejected'
            && $mail->adminNotes === 'Please provide accreditation papers.';
    });
});

test('non-admin cannot approve or reject organization update requests', function () {
    $organization = Organization::factory()->create();
    $otherOrg = Organization::factory()->create();

    $updateRequest = OrganizationUpdateRequest::factory()->create([
        'organization_id' => $organization->id,
        'status' => 'pending',
    ]);

    $this->actingAs($otherOrg, 'organization')
        ->patch(route('admin.organizations.update-requests.approve', $updateRequest))
        ->assertForbidden();

    $this->actingAs($otherOrg, 'organization')
        ->patch(route('admin.organizations.update-requests.reject', $updateRequest))
        ->assertForbidden();
});
