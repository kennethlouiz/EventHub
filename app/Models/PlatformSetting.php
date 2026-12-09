<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Persist platform preferences consumed by settings-aware application modules.
 *
 * current() creates defaults if no row exists; it is not a read-only accessor
 * or a DB uniqueness constraint. A stored timezone preference must not be assumed
 * to replace config('app.timezone') at every datetime call site.
 */
class PlatformSetting extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'site_name',
        'support_email',
        'academic_year',
        'semester',
        'public_registration_enabled',
        'event_auto_approval_enabled',
        'max_registration_days',
        'facebook_page_url',
        'timezone',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'public_registration_enabled' => 'boolean',
            'event_auto_approval_enabled' => 'boolean',
            'max_registration_days' => 'integer',
        ];
    }

    /**
     * Return the singleton platform settings row, creating defaults if needed.
     */
    public static function current(): self
    {
        return static::query()->firstOrCreate([], [
            'site_name' => 'CSPC EventHub',
            'support_email' => 'support@cspc.edu.ph',
            'academic_year' => '2025-2026',
            'semester' => '2nd',
            'public_registration_enabled' => true,
            'event_auto_approval_enabled' => false,
            'max_registration_days' => 30,
            'facebook_page_url' => 'https://facebook.com/cspceventhub',
            'timezone' => 'Asia/Manila',
        ]);
    }
}
