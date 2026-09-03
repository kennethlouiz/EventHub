<?php

namespace App\Support;

class Venues
{
    /**
     * Campus venue presets available when creating events.
     *
     * @var list<string>
     */
    public const OPTIONS = [
        'CSPC Gymnasium',
        'CSPC Auditorium',
        'NCPS Field',
        'CSPC Library',
        'AVR Room',
        'CSPC Oval',
    ];

    /**
     * @return list<string>
     */
    public static function options(): array
    {
        return self::OPTIONS;
    }

    public static function isPreset(?string $venue): bool
    {
        if ($venue === null || trim($venue) === '') {
            return false;
        }

        return in_array(trim($venue), self::OPTIONS, true);
    }
}
