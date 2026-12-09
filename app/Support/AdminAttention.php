<?php

namespace App\Support;

use App\Models\Event;
use App\Models\Organization;

/** Authoritative review counts shared by the admin sidebar and lightweight refresh endpoint. */
class AdminAttention
{
    /** @return array{pendingEvents: int, pendingOrganizations: int} */
    public function counts(): array
    {
        return [
            'pendingEvents' => Event::query()->where('verification_status', EventVerification::PENDING)->count(),
            'pendingOrganizations' => Organization::query()->where('status', 'pending')->count(),
        ];
    }
}
