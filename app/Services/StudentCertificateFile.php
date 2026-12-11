<?php

namespace App\Services;

use App\Models\Certificate;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Cache generated participation PNGs on the private disk.
 *
 * Coordinates concurrent generation with the configured cache lock store.
 * Certificate eligibility is enforced upstream, not by this file service.
 */
class StudentCertificateFile
{
    public function __construct(private StudentCertificateImage $image) {}

    /**
     * Read or render PNG bytes, then persist the verified private object key.
     *
     * Generation uses a 120-second lock lease and waits at most ten seconds.
     * A recorded key is read directly; a missing/corrupt object raises an error
     * rather than silently replacing an issued certificate.
     *
     * @throws RuntimeException When reading, publishing or saving the key fails.
     * @throws LockTimeoutException When generation stays locked.
     */
    public function png(Certificate $certificate): string
    {
        $disk = Storage::disk('private');
        $suffix = $certificate->event->certificate_template ? '' : '-default-v2';
        $path = "student-certificates/{$certificate->id}-{$certificate->certificate_code}{$suffix}.png";

        if ($certificate->file_path && str_ends_with($certificate->file_path, '.png')) {
            return $this->read($disk, $certificate->file_path);
        }

        return Cache::lock("student-certificate:{$certificate->id}", 120)->block(10, function () use ($certificate, $disk, $path): string {
            $certificate->refresh();

            if ($certificate->file_path && str_ends_with($certificate->file_path, '.png')) {
                return $this->read($disk, $certificate->file_path);
            }

            if (! $disk->exists($path)) {
                $this->publish($disk, $path, $this->image->render($certificate));
            }

            $png = $this->read($disk, $path);
            if (! $certificate->update(['file_path' => $path])) {
                throw new RuntimeException("Could not save the file path for certificate {$certificate->id}.");
            }

            return $png;
        });
    }

    /** Replace a legacy default copy only after backing up and verifying its replacement. */
    public function repairDefault(Certificate $certificate): bool
    {
        return Cache::lock("student-certificate:{$certificate->id}", 120)->block(10, function () use ($certificate): bool {
            $certificate->refresh()->load(['event.organization', 'student']);
            $original = $certificate->file_path;
            if ($certificate->event->certificate_template || ! $original || str_ends_with($original, '-default-v2.png')) {
                return false;
            }
            $disk = Storage::disk('private');
            $png = $this->read($disk, $original);
            $backup = "student-certificates/backups/default-v2/{$certificate->id}";
            if (! $disk->exists($backup.'/original.png')) {
                $this->publish($disk, $backup.'/original.png', $png);
            }
            if ($this->read($disk, $backup.'/original.png') !== $png) {
                throw new RuntimeException('Certificate backup does not match the original.');
            }
            $manifest = json_encode(['file_path' => $original, 'certificate_id' => $certificate->id, 'certificate_code' => $certificate->certificate_code, 'issued_at' => $certificate->issued_at?->toIso8601String()], JSON_THROW_ON_ERROR);
            if (! $disk->exists($backup.'/manifest.json') && ! $disk->put($backup.'/manifest.json', $manifest)) {
                throw new RuntimeException('Could not save certificate backup metadata.');
            }
            if ($disk->get($backup.'/manifest.json') !== $manifest) {
                throw new RuntimeException('Certificate backup metadata does not match.');
            }
            $path = "student-certificates/{$certificate->id}-{$certificate->certificate_code}-default-v2.png";
            $replacement = $this->image->render($certificate);
            $this->publish($disk, $path, $replacement);
            if ($this->read($disk, $path) !== $replacement) {
                throw new RuntimeException('Stored replacement does not match the rendered certificate.');
            }
            if (! $certificate->update(['file_path' => $path])) {
                throw new RuntimeException('Could not save the repaired certificate reference.');
            }

            return true;
        });
    }

    private function read(FilesystemAdapter $disk, string $path): string
    {
        $png = $disk->get($path);
        if ($png === null || ! str_starts_with($png, "\x89PNG\r\n\x1a\n") || @getimagesizefromstring($png) === false) {
            throw new RuntimeException("The certificate image at {$path} is unavailable.");
        }

        return $png;
    }

    /**
     * Write a temporary object, move to its final key and attempt temp cleanup.
     *
     * Adapter move semantics differ: an S3 move must not be described as a
     * filesystem-atomic rename or part of a database transaction.
     */
    private function publish(FilesystemAdapter $disk, string $path, string $png): void
    {
        $temporaryPath = $path.'.'.Str::uuid().'.tmp';

        try {
            if (! $disk->put($temporaryPath, $png) || ! $disk->move($temporaryPath, $path)) {
                throw new RuntimeException("Could not save the certificate image at {$path}.");
            }
        } finally {
            $disk->delete($temporaryPath);
        }
    }
}
