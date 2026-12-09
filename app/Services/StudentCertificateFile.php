<?php

namespace App\Services;

use App\Models\Certificate;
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
     * @throws \Illuminate\Contracts\Cache\LockTimeoutException When generation stays locked.
     */
    public function png(Certificate $certificate): string
    {
        $disk = Storage::disk('private');
        $path = "student-certificates/{$certificate->id}-{$certificate->certificate_code}.png";

        if ($certificate->file_path === $path) {
            return $this->read($disk, $path);
        }

        return Cache::lock("student-certificate:{$certificate->id}", 120)->block(10, function () use ($certificate, $disk, $path): string {
            $certificate->refresh();

            if ($certificate->file_path === $path) {
                return $this->read($disk, $path);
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

    private function read(FilesystemAdapter $disk, string $path): string
    {
        $png = $disk->get($path);
        if ($png === null || ! str_starts_with($png, "\x89PNG\r\n\x1a\n")) {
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
