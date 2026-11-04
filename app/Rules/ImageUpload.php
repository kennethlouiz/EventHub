<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Http\UploadedFile;
use Illuminate\Translation\PotentiallyTranslatedString;

class ImageUpload implements ValidationRule
{
    /**
     * ISO BMFF brands used by AVIF and HEIC/HEIF still images.
     *
     * @var list<string>
     */
    private const CONTAINER_BRANDS = ['avif', 'avis', 'heic', 'heix', 'heif', 'mif1', 'msf1'];

    /**
     * Run the validation rule.
     *
     * @param  Closure(string, ?string=): PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! $value instanceof UploadedFile || ! $value->isValid()) {
            $fail('The :attribute must be an image.');

            return;
        }

        $mime = strtolower((string) $value->getMimeType());

        if ($mime === 'image/svg+xml') {
            $fail('The :attribute must be an image.');

            return;
        }

        if (str_starts_with($mime, 'image/') || $this->hasImageSignature($value)) {
            return;
        }

        $fail('The :attribute must be an image.');
    }

    /**
     * Detect image formats that PHP's file detector often labels as generic binary.
     */
    private function hasImageSignature(UploadedFile $file): bool
    {
        $path = $file->getRealPath() ?: $file->getPathname();
        $handle = fopen($path, 'rb');

        if ($handle === false) {
            return false;
        }

        $header = fread($handle, 32);
        fclose($handle);

        if (! is_string($header) || $header === '') {
            return false;
        }

        if (str_starts_with($header, "\xFF\xD8\xFF")
            || str_starts_with($header, "\x89PNG\r\n\x1A\n")
            || str_starts_with($header, 'GIF87a')
            || str_starts_with($header, 'GIF89a')
            || str_starts_with($header, 'BM')
            || str_starts_with($header, "II*\x00")
            || str_starts_with($header, "MM\x00*")
            || str_starts_with($header, "\xFF\x0A")
            || str_starts_with($header, "\x00\x00\x00\x0CJXL ")) {
            return true;
        }

        if (strlen($header) >= 12
            && str_starts_with($header, 'RIFF')
            && substr($header, 8, 4) === 'WEBP') {
            return true;
        }

        return strlen($header) >= 12
            && substr($header, 4, 4) === 'ftyp'
            && in_array(substr($header, 8, 4), self::CONTAINER_BRANDS, true);
    }
}
