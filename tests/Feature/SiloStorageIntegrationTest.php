<?php

use App\Models\Student;
use Aws\S3\Exception\S3Exception;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

test('real Silo stores application uploads and enforces bucket isolation', function () {
    if (getenv('RUN_SILO_STORAGE_TESTS') !== '1') {
        $this->markTestSkipped('Set RUN_SILO_STORAGE_TESTS=1 and supply the restricted Silo credentials.');
    }

    expect(config('filesystems.backend'))->toBe('silo');
    $public = Storage::disk('public');
    $private = Storage::disk('private');
    $privatePath = 'integration-checks/'.Str::uuid().'.txt';
    $publicPath = null;

    try {
        $student = Student::factory()->create();
        $this->actingAs($student, 'student')->post(route('student.avatar.store'), [
            'avatar' => UploadedFile::fake()->image('silo-check.png', 10, 10),
        ])->assertSessionHasNoErrors();
        $publicPath = $student->fresh()->getRawOriginal('avatar');
        expect($publicPath)->toStartWith('avatars/');
        $bytes = $public->get($publicPath);
        expect($bytes)->toStartWith("\x89PNG");
        expect($private->put($privatePath, 'Private Silo integration check'))->toBeTrue()
            ->and($private->get($privatePath))->toBe('Private Silo integration check');

        $applicationUrl = rtrim((string) getenv('SILO_TEST_APP_URL'), '/');
        if ($applicationUrl !== '') {
            $response = Http::timeout(30)->get($applicationUrl.'/storage/'.$publicPath);
            expect($response->status())->toBe(200)->and($response->body())->toBe($bytes);
            expect(Http::timeout(30)->get($applicationUrl.'/storage/'.$privatePath)->status())->toBe(404);
        }

        $endpoint = rtrim((string) config('filesystems.disks.public.endpoint'), '/');
        foreach ([['public', $publicPath], ['private', $privatePath]] as [$disk, $path]) {
            $bucket = config('filesystems.disks.'.$disk.'.bucket');
            expect(Http::timeout(30)->get($endpoint.'/'.$bucket.'/'.$path)->status())->toBe(403);
        }

        try {
            $buckets = $public->getClient()->listBuckets()['Buckets'] ?? [];
            foreach ($buckets as $bucket) {
                expect($bucket['Name'])->toBeIn([
                    config('filesystems.disks.public.bucket'),
                    config('filesystems.disks.private.bucket'),
                ]);
            }
        } catch (S3Exception $exception) {
            expect($exception->getStatusCode())->toBe(403);
        }

        try {
            $public->getClient()->listObjectsV2([
                'Bucket' => getenv('SILO_TEST_DENIED_BUCKET') ?: 'eventhub-denied-'.Str::lower(Str::random(16)),
            ]);
            $this->fail('Application credentials must not read unrelated buckets.');
        } catch (S3Exception $exception) {
            expect($exception->getStatusCode())->toBe(403);
        }

        $renamed = $privatePath.'.renamed';
        expect($private->move($privatePath, $renamed))->toBeTrue()
            ->and($private->get($renamed))->toBe('Private Silo integration check');
        $privatePath = $renamed;
    } finally {
        if ($publicPath !== null) {
            $public->delete($publicPath);
        }
        $private->delete($privatePath);
    }
});
