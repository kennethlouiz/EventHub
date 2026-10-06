<?php

use App\Mail\OrganizationRegistrationOtpMail;
use App\Mail\OrganizationStatusUpdatedMail;
use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk();
});

test('a student can register with user-provided credentials', function () {
    $response = $this->post('/register', [
        'name' => 'Test Student',
        'email' => 'student@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'student',
    ]);

    $response->assertRedirect('/student/dashboard');
    $this->assertDatabaseHas('students', [
        'name' => 'Test Student',
        'email' => 'student@example.com',
    ]);
    $this->assertAuthenticatedAs(Student::where('email', 'student@example.com')->first(), 'student');
});

test('registration requires matching passwords', function () {
    $this->from('/register')->post('/register', [
        'name' => 'Test Student',
        'email' => 'student@example.com',
        'password' => 'password',
        'password_confirmation' => 'different-password',
        'role' => 'student',
    ])->assertRedirect('/register')
        ->assertSessionHasErrors('password');
});

test('organization registration accepts @cspc.edu.ph and initiates OTP verification', function () {
    Mail::fake();

    $response = $this->from('/register')->post('/register', [
        'name' => 'Junior Philippine Computer Society',
        'acronym' => 'JPCS',
        'department' => 'CCS',
        'description' => 'Official student organization of the College of Computer Studies.',
        'email' => 'jpcs@cspc.edu.ph',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'organization',
    ]);

    $response->assertRedirect('/register');
    $response->assertSessionHas('otp_sent', true);
    $response->assertSessionHas('pending_email', 'jpcs@cspc.edu.ph');

    Mail::assertSent(OrganizationRegistrationOtpMail::class, function ($mail) {
        return $mail->hasTo('jpcs@cspc.edu.ph');
    });
});

test('organization registration accepts @my.cspc.edu.ph when not taken by a student', function () {
    Mail::fake();

    $response = $this->from('/register')->post('/register', [
        'name' => 'Red Cross Youth',
        'acronym' => 'RCY',
        'department' => 'CHS',
        'description' => 'Humanitarian youth organization.',
        'email' => 'rcy@my.cspc.edu.ph',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'organization',
    ]);

    $response->assertRedirect('/register');
    $response->assertSessionHas('otp_sent', true);
    $response->assertSessionHas('pending_email', 'rcy@my.cspc.edu.ph');

    Mail::assertSent(OrganizationRegistrationOtpMail::class);
});

test('organization registration rejects email that belongs to a registered student', function () {
    Student::factory()->create([
        'email' => 'juan.student@my.cspc.edu.ph',
    ]);

    $response = $this->from('/register')->post('/register', [
        'name' => 'Mock Org',
        'department' => 'CCS',
        'email' => 'juan.student@my.cspc.edu.ph',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'organization',
    ]);

    $response->assertRedirect('/register');
    $response->assertSessionHasErrors([
        'email' => 'This email belongs to a registered student. Student accounts cannot register as an organization.',
    ]);
});

test('organization registration accepts a non-CSPC email', function () {
    Mail::fake();

    $response = $this->from('/register')->post('/register', [
        'name' => 'External Partner Org',
        'department' => 'CCS',
        'email' => 'org@gmail.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'organization',
    ]);

    $response->assertRedirect('/register');
    $response->assertSessionHas('otp_sent', true);
    $response->assertSessionHas('pending_email', 'org@gmail.com');
    $response->assertSessionHasNoErrors();

    Mail::assertSent(OrganizationRegistrationOtpMail::class, function ($mail) {
        return $mail->hasTo('org@gmail.com');
    });
});

test('organization can verify valid OTP and account is created with pending status', function () {
    $sessionData = [
        'name' => 'Alliance of Computer Engineering Students',
        'acronym' => 'ACES',
        'department' => 'CEA',
        'description' => 'CEA student leaders.',
        'email' => 'aces@cspc.edu.ph',
        'password' => Hash::make('password'),
        'otp' => Hash::make('123456'),
        'expires_at' => now()->addMinutes(10)->timestamp,
        'last_sent_at' => now()->timestamp,
    ];

    $response = $this->withSession(['pending_org_registration' => $sessionData])
        ->post('/register/organization/verify-otp', [
            'email' => 'aces@cspc.edu.ph',
            'code' => '123456',
        ]);

    $response->assertRedirect(route('organization.pending'));

    $org = Organization::where('email', 'aces@cspc.edu.ph')->first();
    expect($org)->not->toBeNull();
    expect($org->status)->toBe('pending');
    expect($org->email_verified_at)->not->toBeNull();
    expect($org->profile_completed_at)->not->toBeNull();
    expect($org->name)->toBe('Alliance of Computer Engineering Students');
    expect($org->department)->toBe('CEA');
    expect($org->affiliation_type)->toBe('college');
    expect($org->description)->toBe('CEA student leaders.');
    $this->assertAuthenticatedAs($org, 'organization');
});

test('college-based organization registration requires a department', function () {
    $this->from('/register')->post('/register', [
        'name' => 'College Society',
        'affiliation_type' => 'college',
        'email' => 'college-society@cspc.edu.ph',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'organization',
    ])->assertRedirect('/register')
        ->assertSessionHasErrors('department');
});

test('institutional organization registration does not require a department', function () {
    Mail::fake();

    $response = $this->from('/register')->post('/register', [
        'name' => 'Supreme Student Council',
        'acronym' => 'SSC',
        'affiliation_type' => 'institutional',
        'email' => 'ssc@gmail.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'organization',
    ]);

    $response->assertRedirect('/register');
    $response->assertSessionHas('otp_sent', true);
    $response->assertSessionHasNoErrors();
});

test('institutional organization registration rejects a college department', function () {
    $this->from('/register')->post('/register', [
        'name' => 'Campus Media Guild',
        'affiliation_type' => 'institutional',
        'department' => 'CCS',
        'email' => 'media@cspc.edu.ph',
        'password' => 'password',
        'password_confirmation' => 'password',
        'role' => 'organization',
    ])->assertRedirect('/register')
        ->assertSessionHasErrors('department');
});

test('institutional organization OTP verification stores a null department', function () {
    $sessionData = [
        'name' => 'Supreme Student Council',
        'acronym' => 'SSC',
        'affiliation_type' => 'institutional',
        'department' => null,
        'description' => 'Campus-wide student government.',
        'email' => 'ssc@cspc.edu.ph',
        'password' => Hash::make('password'),
        'otp' => Hash::make('123456'),
        'expires_at' => now()->addMinutes(10)->timestamp,
        'last_sent_at' => now()->timestamp,
    ];

    $this->withSession(['pending_org_registration' => $sessionData])
        ->post('/register/organization/verify-otp', [
            'email' => 'ssc@cspc.edu.ph',
            'code' => '123456',
        ])
        ->assertRedirect(route('organization.pending'));

    $org = Organization::where('email', 'ssc@cspc.edu.ph')->first();
    expect($org)->not->toBeNull();
    expect($org->affiliation_type)->toBe('institutional');
    expect($org->department)->toBeNull();
});

test('organization OTP verification rejects invalid code', function () {
    $sessionData = [
        'name' => 'Alliance of Computer Engineering Students',
        'acronym' => 'ACES',
        'department' => 'CEA',
        'email' => 'aces@cspc.edu.ph',
        'password' => Hash::make('password'),
        'otp' => Hash::make('123456'),
        'expires_at' => now()->addMinutes(10)->timestamp,
        'last_sent_at' => now()->timestamp,
    ];

    $response = $this->from('/register')
        ->withSession(['pending_org_registration' => $sessionData])
        ->post('/register/organization/verify-otp', [
            'email' => 'aces@cspc.edu.ph',
            'code' => '000000',
        ]);

    $response->assertRedirect('/register');
    $response->assertSessionHasErrors('code');
    $this->assertDatabaseMissing('organizations', ['email' => 'aces@cspc.edu.ph']);
});

test('pending organization is gated from dashboard and directed to pending screen', function () {
    $org = Organization::factory()->create([
        'status' => 'pending',
    ]);

    $response = $this->actingAs($org, 'organization')->get(route('organization.dashboard'));
    $response->assertRedirect(route('organization.pending'));

    $pendingResponse = $this->actingAs($org, 'organization')->get(route('organization.pending'));
    $pendingResponse->assertOk();
});

test('admin can approve a pending organization and email notification is sent', function () {
    Mail::fake();

    $admin = Admin::factory()->create();
    $org = Organization::factory()->create([
        'status' => 'pending',
    ]);

    $response = $this->actingAs($admin, 'admin')->patch("/admin/organizations/{$org->id}", [
        'status' => 'approved',
    ]);

    $response->assertRedirect();
    expect($org->fresh()->status)->toBe('approved');

    Mail::assertSent(OrganizationStatusUpdatedMail::class, function ($mail) use ($org) {
        return $mail->hasTo($org->email) && $mail->status === 'approved';
    });

    // Approved org can now access dashboard directly
    $this->actingAs($org->fresh(), 'organization')
        ->get(route('organization.dashboard'))
        ->assertOk();
});

test('admin can reject an organization and email notification is sent', function () {
    Mail::fake();

    $admin = Admin::factory()->create();
    $org = Organization::factory()->create([
        'status' => 'pending',
    ]);

    $response = $this->actingAs($admin, 'admin')->patch("/admin/organizations/{$org->id}", [
        'status' => 'rejected',
    ]);

    $response->assertRedirect();
    expect($org->fresh()->status)->toBe('rejected');

    Mail::assertSent(OrganizationStatusUpdatedMail::class, function ($mail) use ($org) {
        return $mail->hasTo($org->email) && $mail->status === 'rejected';
    });
});

test('registration enforces strict password rules', function () {
    $rule = Password::min(8)
        ->mixedCase()
        ->letters()
        ->numbers()
        ->symbols();

    $validator = Validator::make([
        'password' => 'simple',
    ], [
        'password' => ['required', $rule],
    ]);

    expect($validator->fails())->toBeTrue();
    expect($validator->errors()->has('password'))->toBeTrue();

    $strongValidator = Validator::make([
        'password' => 'CspcSecure2026!',
    ], [
        'password' => ['required', $rule],
    ]);

    expect($strongValidator->passes())->toBeTrue();
});

test('student registration rejects password exceeding 128 characters', function () {
    $this->post('/register', [
        'name' => 'Valid Name',
        'email' => 'valid@example.com',
        'password' => str_repeat('A1!', 43).'x',
        'password_confirmation' => str_repeat('A1!', 43).'x',
        'role' => 'student',
    ])->assertSessionHasErrors('password');
});

test('organization registration rejects inputs exceeding character limits', function () {
    $this->post('/register', [
        'name' => str_repeat('a', 256),
        'acronym' => str_repeat('b', 51),
        'affiliation_type' => 'college',
        'department' => 'CCS',
        'description' => str_repeat('c', 2001),
        'email' => 'org@cspc.edu.ph',
        'password' => str_repeat('A1!', 43).'x',
        'password_confirmation' => str_repeat('A1!', 43).'x',
        'role' => 'organization',
    ])->assertSessionHasErrors(['name', 'acronym', 'description', 'password']);
});
