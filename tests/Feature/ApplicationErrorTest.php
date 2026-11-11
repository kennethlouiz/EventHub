<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

test('common errors use themed pages for initial and inertia requests', function (int $status, bool $inertia) {
    Route::middleware('web')->get('/test-error', function () use ($status): void {
        abort($status, 'Private diagnostic detail', ['Retry-After' => '60']);
    });

    $response = $this->get('/test-error', $inertia ? ['X-Inertia' => 'true', 'Accept' => 'text/html', 'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(Request::create('/test-error'))] : []);

    $response->assertStatus($status);
    if ($inertia) {
        $response->assertHeader('X-Inertia', 'true')
            ->assertJsonPath('component', 'error')
            ->assertJsonPath('props.status', $status)
            ->assertJsonPath('props.message', null)
            ->assertJsonPath('props.auth.user', null)
            ->assertJsonPath('props.recovery_url', route('home'));
    } else {
        $response->assertInertia(fn ($page) => $page
            ->component('error')
            ->where('status', $status)
            ->where('message', null)
            ->where('auth.user', null)
            ->where('recovery_url', route('home'))
        );
    }
    $response->assertHeader('Retry-After', '60');
})->with([403, 404, 419, 429, 500, 503])->with([false, true]);

test('unmatched routes render themed not found even outside inertia middleware', function () {
    $this->get('/this-page-does-not-exist')->assertNotFound()
        ->assertInertia(fn ($page) => $page->component('error')->where('status', 404));
});

test('error page keeps authenticated recovery and authentication state', function () {
    $student = Student::factory()->create();
    $this->actingAs($student, 'student')->get('/this-page-does-not-exist')
        ->assertNotFound()->assertInertia(fn ($page) => $page
        ->where('auth.user.id', $student->id)
        ->where('recovery_url', route('dashboard'))
        );
});

test('json error responses are not converted to pages', function () {
    $this->getJson('/this-page-does-not-exist')->assertNotFound()
        ->assertJsonStructure(['message'])->assertJsonMissingPath('component');
});

test('expired form recovery reloads a safe get page instead of replaying the post', function (bool $sameOrigin) {
    Route::middleware('web')->post('/test-expired-form', function (): void {
        abort(419);
    });
    $this->post('/test-expired-form', [], ['Referer' => $sameOrigin ? url('/before-form') : 'https://example.org/foreign'])
        ->assertStatus(419)->assertInertia(fn ($page) => $page
        ->component('error')
        ->where('reload_url', $sameOrigin ? url('/before-form') : route('home'))
        );
})->with([true, false]);
