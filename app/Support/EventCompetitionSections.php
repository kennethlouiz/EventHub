<?php

namespace App\Support;

/** Centralize which competition kind owns each nested sports/cultural request section. */
class EventCompetitionSections
{
    /**
     * @var list<string>
     */
    private const SPORTS_KINDS = ['sports', 'sports_and_cultural'];

    /**
     * @var list<string>
     */
    private const CULTURAL_KINDS = ['cultural', 'sports_and_cultural'];

    /**
     * @var list<string>
     */
    private const CUSTOM_KINDS = ['custom'];

    public static function includesSports(?string $category, ?string $kind): bool
    {
        return $category === 'competition'
            && $kind !== null
            && in_array($kind, self::SPORTS_KINDS, true);
    }

    public static function includesCultural(?string $category, ?string $kind): bool
    {
        return $category === 'competition'
            && $kind !== null
            && in_array($kind, self::CULTURAL_KINDS, true);
    }

    public static function includesCustom(?string $category, ?string $kind): bool
    {
        return $category === 'competition'
            && $kind !== null
            && in_array($kind, self::CUSTOM_KINDS, true);
    }

    /**
     * @return list<string>
     */
    public static function sportRequestKeys(): array
    {
        return [
            'sports',
            'sport_type',
            'sport_format',
            'sport_venue',
            'sport_schedule',
            'sport_officials',
            'bracket_format',
        ];
    }

    /**
     * @return list<string>
     */
    public static function culturalRequestKeys(): array
    {
        return [
            'culturals',
            'cultural_contests',
            'cultural_contest_mechanics',
            'cultural_judging_criteria',
            'cultural_venue',
            'cultural_judges',
            'cultural_performance_schedule',
        ];
    }

    /**
     * Drop sport/cultural fields when the category is not competition so leftover
     * form defaults do not trip `prohibited` rules. Within competition, leave
     * inactive section keys present so `prohibited` still rejects them.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public static function stripInactiveInput(array $input): array
    {
        if (($input['category'] ?? null) === 'competition') {
            return $input;
        }

        foreach ([
            ...self::sportRequestKeys(),
            ...self::culturalRequestKeys(),
        ] as $key) {
            unset($input[$key]);
        }

        unset($input['competition_kind']);

        return $input;
    }
}
