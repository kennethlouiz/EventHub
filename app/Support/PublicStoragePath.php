<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Translate legacy public URLs and disk-relative keys at persistence/presentation boundaries.
 *
 * URL parsing is compatibility normalization, not an allow-list or authorization
 * check. Private proposal/certificate keys must use their protected endpoints.
 */
class PublicStoragePath
{
    /**
     * Normalize a stored public-disk value into a relative path for the database.
     */
    public static function toStoredPath(?string $value): ?string
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        $value = trim($value);

        if (Str::startsWith($value, ['http://', 'https://'])) {
            $path = parse_url($value, PHP_URL_PATH) ?: '';
            $value = $path;
        }

        $value = Str::of($value)
            ->ltrim('/')
            ->replaceFirst('storage/', '')
            ->toString();

        return $value !== '' ? $value : null;
    }

    /**
     * Build a public URL from a relative storage path (or legacy absolute URL).
     */
    public static function toUrl(?string $value): ?string
    {
        $path = self::toStoredPath($value);

        if ($path === null) {
            return null;
        }

        return Storage::disk('public')->url($path);
    }
}
