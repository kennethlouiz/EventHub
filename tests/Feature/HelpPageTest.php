<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\PlatformSetting;
use App\Models\Student;
use App\Support\HelpFaqs;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Illuminate\Support\Facades\Route;

test('guests are redirected to the login page', function () {
    $this->get(route('help'))
        ->assertRedirect(route('login'));
});

test('authenticated users see role-specific help faqs', function (string $guard, string $model) {
    $user = $model::factory()->create();
    $firstTopics = ['student' => 'student-account', 'organization' => 'organization-approval', 'admin' => 'admin-organizations'];
    $firstSteps = ['student' => 'student-account', 'organization' => 'organization-create', 'admin' => 'admin-organizations'];

    $this->actingAs($user, $guard)
        ->get(route('help'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('help')
            ->where('role', $guard)
            ->where('audience', $guard)
            ->where('available_audiences', [$guard])
            ->where('faqs.0.id', $firstTopics[$guard])
            ->where('workflows.0.topic_id', $firstSteps[$guard])
            ->where('workflows.0.number', 1)
            ->has('support_email')
            ->where('faqs', fn ($faqs) => collect($faqs)->contains('id', 'common-errors'))
        );
})->with([
    'student' => ['student', Student::class],
    'organization' => ['organization', Organization::class],
    'admin' => ['admin', Admin::class],
]);

test('direct help visits stay in student guide even with a selected officer workspace', function () {
    $membership = OrganizationOfficer::factory()->withDuties(['attendance'])->create();
    $this->actingAs($membership->student, 'student')
        ->withSession([OrganizationContext::SESSION_KEY => $membership->organization_id])
        ->get(route('help'))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('role', 'student')
        ->where('audience', 'student')
        ->where('available_audiences', ['student', 'officer'])
        ->where('workspace.id', $membership->organization_id)
        ->where('faqs.0.id', 'student-account')
        );
});

test('overview only officer help includes workspace identity and no optional tasks', function () {
    $membership = OrganizationOfficer::factory()->withDuties([])->create(['position' => 'Secretary']);
    $this->actingAs($membership->student, 'student')
        ->withSession([OrganizationContext::SESSION_KEY => $membership->organization_id])
        ->get(route('help', ['audience' => 'officer']))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('role', 'student')
        ->where('audience', 'officer')
        ->where('workspace.name', $membership->organization->name)
        ->where('workspace.position', 'Secretary')
        ->where('workspace.duties', [])
        ->where('faqs', fn ($items) => collect($items)->pluck('id')->all() === ['officer-workspace', 'officer-access', 'organization-overview', 'common-errors'])
        ->where('workflows', fn ($items) => collect($items)->pluck('topic_id')->all() === ['officer-workspace', 'organization-overview'])
        );
});

test('officer help reads current duties and can switch back to student help', function () {
    $membership = OrganizationOfficer::factory()->withDuties(['attendance'])->create();
    $this->actingAs($membership->student, 'student')
        ->withSession([OrganizationContext::SESSION_KEY => $membership->organization_id]);
    $this->get(route('help', ['audience' => 'officer']))->assertOk()
        ->assertInertia(fn ($page) => $page->where('faqs', fn ($items) => collect($items)->contains('id', 'organization-attendance') && ! collect($items)->contains('id', 'organization-create')));

    $membership->update(['duties' => ['registration_responses']]);
    $this->get(route('help', ['audience' => 'officer']))->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('workspace.duties', ['registration_responses'])
            ->where('faqs', fn ($items) => collect($items)->contains('id', 'organization-responses') && ! collect($items)->contains('id', 'organization-attendance'))
        );
    $this->get(route('help', ['audience' => 'student']))->assertOk()
        ->assertInertia(fn ($page) => $page->where('audience', 'student')->where('faqs.0.id', 'student-account'));
});

test('officers never receive organization account management guides even with every duty', function () {
    $membership = OrganizationOfficer::factory()->withDuties(OfficerDuties::ALL)->create();
    $this->actingAs($membership->student, 'student')
        ->withSession([OrganizationContext::SESSION_KEY => $membership->organization_id])
        ->get(route('help', ['audience' => 'officer']))->assertOk()
        ->assertInertia(fn ($page) => $page->where('faqs', function ($items): bool {
            $ids = collect($items)->pluck('id');

            return $ids->contains('organization-registration-form') && $ids->contains('organization-reports')
                && $ids->intersect(['organization-officers', 'organization-profile', 'organization-approval'])->isEmpty();
        }));
});

test('invalid or unavailable audiences fall back to the actual authenticated role', function (string $guard, string $model, mixed $requested) {
    $this->actingAs($model::factory()->create(), $guard)
        ->get(route('help', ['audience' => $requested]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('role', $guard)->where('audience', $guard)->where('available_audiences', [$guard]));
})->with([
    ['student', Student::class, 'officer'],
    ['student', Student::class, 'admin'],
    ['student', Student::class, ['officer']],
    ['student', Student::class, 'unknown'],
    ['organization', Organization::class, 'admin'],
    ['organization', Organization::class, 'officer'],
    ['admin', Admin::class, 'student'],
]);

test('revoked or foreign workspace membership falls back to student help', function (bool $revoked) {
    $membership = OrganizationOfficer::factory()->withDuties(['events'])->create();
    $student = $membership->student;
    $workspaceId = $revoked ? $membership->organization_id : Organization::factory()->create()->id;
    if ($revoked) {
        $membership->delete();
    }
    $this->actingAs($student, 'student')->withSession([OrganizationContext::SESSION_KEY => $workspaceId])
        ->get(route('help', ['audience' => 'officer']))->assertOk()
        ->assertInertia(fn ($page) => $page->where('audience', 'student')->where('workspace', null)->where('available_audiences', ['student']))
        ->assertSessionMissing(OrganizationContext::SESSION_KEY);
})->with([true, false]);

test('help catalog has stable identifiers valid get links and populated topics', function (string $audience) {
    $content = HelpFaqs::forAudience($audience, OfficerDuties::ALL);
    $topics = collect($content['faqs']);
    expect($topics->pluck('id')->unique()->count())->toBe($topics->count());
    foreach ($topics as $topic) {
        expect($topic['id'])->toMatch('/^[a-z0-9-]+$/')
            ->and($topic['steps'])->not->toBeEmpty();
        if ($topic['action'] !== null) {
            $route = Route::getRoutes()->getByName($topic['action']['route']);
            expect($route)->not->toBeNull()
                ->and($route->methods())->toContain('GET')
                ->and($topic['action']['href'])->toBe(route($topic['action']['route']));
        }
    }
    foreach ($content['quick_topics'] as $category) {
        expect($category['count'])->toBe($topics->where('category', $category['id'])->count())->toBeGreaterThan(0);
    }
    expect(collect($content['quick_topics'])->pluck('id')->all())->toBe($topics->pluck('category')->unique()->values()->all());
    foreach ($content['workflows'] as $index => $step) {
        expect($step['number'])->toBe($index + 1)
            ->and($topics->contains('id', $step['topic_id']))->toBeTrue()
            ->and($step['prerequisite'])->not->toBeEmpty()
            ->and($step['result'])->not->toBeEmpty();
    }
})->with(['student', 'organization', 'admin', 'officer']);

test('guides describe implemented registration evaluation and certificate prerequisites', function () {
    $student = collect(HelpFaqs::forAudience('student')['faqs'])->keyBy('id');
    expect($student['student-evaluation']['answer'])->toContain('Registered students', 'may require recorded attendance', 'event has started', 'accepting responses')
        ->and(implode(' ', $student['student-certificate']['steps']))->toContain('Download PNG')
        ->and($student['student-certificate']['answer'])->toContain('saved event template', 'evaluation is submitted', 'attendance is recorded');
    $organization = collect(HelpFaqs::forAudience('organization')['faqs'])->keyBy('id');
    expect(implode(' ', $organization['organization-registration-form']['steps']))->toContain('Add question', 'Add section', 'Up/Down', 'Move to section', 'Save', '50 questions')
        ->and($organization['organization-registration-controls']['answer'])->toContain('does not override an expired deadline')
        ->and(implode(' ', $organization['organization-evaluation']['steps']))->toContain('Allow evaluations without recorded attendance')
        ->and(implode(' ', $organization['organization-certificate']['steps']))->toContain('bulk PDF');
    $text = json_encode([...$student->all(), ...$organization->all()]);
    expect($text)->not->toContain('Join Waitlist', 'automatically promoted', 'Manual Check-In', 'Add Field', 'Save Form');
});

test('registration form officers do not receive event publishing or deadline editing tasks', function () {
    $topics = collect(HelpFaqs::forAudience('officer', ['registration_form'])['faqs'])->pluck('id');
    expect($topics)->toContain('organization-registration-form', 'organization-registration-controls')
        ->not->toContain('organization-publish', 'organization-create', 'organization-lifecycle');
});

test('help uses the configured support contact', function () {
    PlatformSetting::current()->update(['support_email' => 'campus-help@example.test']);
    $this->actingAs(Student::factory()->create(), 'student')->get(route('help'))
        ->assertOk()->assertInertia(fn ($page) => $page->where('support_email', 'campus-help@example.test'));
});
