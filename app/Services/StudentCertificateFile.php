<?php

namespace App\Services;

use App\Models\Certificate;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class StudentCertificateFile
{
    public function __construct(private StudentCertificateImage $image) {}

    public function png(Certificate $certificate): string
    {
        $disk = Storage::disk('local');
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
