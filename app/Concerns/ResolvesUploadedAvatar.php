<?php

namespace App\Concerns;

use App\Support\PublicStoragePath;

/**
 * Expand uploaded disk keys at read time while retaining provider avatar URLs.
 *
 * Stored attributes remain backend-independent; switching local/Silo storage
 * changes generated delivery URLs without rewriting account rows.
 */
trait ResolvesUploadedAvatar
{
    public function getAvatarAttribute(?string $value): ?string
    {
        return $this->avatar_type === 'uploaded' ? PublicStoragePath::toUrl($value) : $value;
    }
}
