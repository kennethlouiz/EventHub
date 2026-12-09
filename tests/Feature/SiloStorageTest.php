<?php

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use League\Flysystem\UnableToWriteFile;

test('public files stream through existing URLs with HEAD metadata', function () {
    Storage::fake('public')->put('banners/sample.txt', 'Silo public object');
    $this->get('/storage/banners/sample.txt')->assertOk()
        ->assertHeader('Content-Type', 'text/plain; charset=utf-8')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertStreamedContent('Silo public object');
    $this->head('/storage/banners/sample.txt')->assertOk()->assertHeader('Content-Length', '18');
});

test('public storage cannot expose private objects hidden files or traversed paths', function (string $path) {
    Storage::fake('public')->put('.gitignore', 'hidden');
    Storage::fake('private')->put('event-proposals/proposal.pdf', 'private proposal');
    $this->get('/storage/'.$path)->assertNotFound();
})->with(['event-proposals/proposal.pdf', '.gitignore', 'missing.png', '%2e%2e/private/proposal.pdf', 'folder/%2e%2e/.env', 'folder%5cprivate.txt']);

test('uploaded avatars store relative keys and serialize current public URLs', function (string $guard, string $model) {
    Storage::fake('public');
    $user = $model::factory()->create(['avatar_type' => 'uploaded', 'avatar' => 'http://old-host.invalid/storage/avatars/legacy.png']);
    expect($user->avatar)->toContain('/storage/avatars/legacy.png')->not->toContain('old-host.invalid');
    $route = $guard === 'admin' ? 'avatar.store' : $guard.'.avatar.store';
    $this->actingAs($user, $guard)->post(route($route), [
        'avatar' => UploadedFile::fake()->image('new.png', 10, 10),
    ])->assertSessionHasNoErrors();
    $user->refresh();
    expect($user->getRawOriginal('avatar'))->toStartWith('avatars/')
        ->and($user->avatar)->toContain('/storage/avatars/');
    Storage::disk('public')->assertExists($user->getRawOriginal('avatar'));
})->with([['student', Student::class], ['organization', Organization::class], ['admin', Admin::class]]);

test('external Google avatars remain unchanged', function () {
    $url = 'https://lh3.googleusercontent.com/example';
    expect(Student::factory()->create(['avatar_type' => 'google', 'avatar' => $url])->avatar)->toBe($url);
});

test('a failed replacement upload keeps the previous avatar and object', function () {
    $stored = Storage::fake('public');
    $stored->put('avatars/old.png', 'original');
    $user = Student::factory()->create(['avatar_type' => 'uploaded', 'avatar' => 'avatars/old.png']);
    $disk = Mockery::mock(FilesystemAdapter::class);
    $disk->shouldReceive('putFileAs')->once()->andThrow(UnableToWriteFile::atLocation('avatars/new.png'));
    Storage::shouldReceive('disk')->with('public')->andReturn($disk);
    $this->actingAs($user, 'student')->post(route('student.avatar.store'), [
        'avatar' => UploadedFile::fake()->image('new.png', 10, 10),
    ])->assertSessionHasErrors('avatar');
    expect($user->fresh()->getRawOriginal('avatar'))->toBe('avatars/old.png');
    $stored->assertExists('avatars/old.png');
});

test('storage migration copies both categories verifies matches and retains originals', function () {
    $public = Storage::fake('legacy_public');
    $private = Storage::fake('local');
    $publicTarget = Storage::fake('silo_public');
    $privateTarget = Storage::fake('silo_private');
    $public->put('event-banners/legacy.png', 'public bytes');
    $public->put('.gitignore', '*');
    $private->put('event-proposals/legacy.pdf', 'private bytes');
    $private->put('student-certificates/unfinished.tmp', 'temporary');
    $this->artisan('storage:migrate-to-silo', ['--dry-run' => true])->assertSuccessful();
    $publicTarget->assertMissing('event-banners/legacy.png');
    $privateTarget->assertMissing('event-proposals/legacy.pdf');
    $this->artisan('storage:migrate-to-silo')->expectsOutputToContain('copied and verified: 2')->assertSuccessful();
    expect($publicTarget->get('event-banners/legacy.png'))->toBe('public bytes')
        ->and($privateTarget->get('event-proposals/legacy.pdf'))->toBe('private bytes');
    $publicTarget->assertMissing('.gitignore');
    $privateTarget->assertMissing('student-certificates/unfinished.tmp');
    $public->assertExists('event-banners/legacy.png');
    $private->assertExists('event-proposals/legacy.pdf');
    $this->artisan('storage:migrate-to-silo')->expectsOutputToContain('already matched: 2')->assertSuccessful();
});

test('storage migration refuses to overwrite conflicting destination objects', function () {
    $source = Storage::fake('legacy_public');
    Storage::fake('local');
    $target = Storage::fake('silo_public');
    Storage::fake('silo_private');
    $source->put('avatars/same.png', 'original');
    $target->put('avatars/same.png', 'different');
    $this->artisan('storage:migrate-to-silo')->assertFailed();
    expect($source->get('avatars/same.png'))->toBe('original')
        ->and($target->get('avatars/same.png'))->toBe('different');
});

test('storage migration stops on a failed write and leaves local data intact', function () {
    $source = Storage::fake('legacy_public');
    $source->put('avatars/source.png', 'original');
    $target = Mockery::mock(FilesystemAdapter::class);
    $target->shouldReceive('exists')->with('avatars/source.png')->andReturnFalse();
    $target->shouldReceive('put')->once()->andReturnFalse();
    Storage::shouldReceive('disk')->with('legacy_public')->andReturn($source);
    Storage::shouldReceive('disk')->with('silo_public')->andReturn($target);
    $this->artisan('storage:migrate-to-silo')->assertFailed();
    expect($source->get('avatars/source.png'))->toBe('original');
});
