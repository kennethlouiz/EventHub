<?php

namespace App\Support;

use App\Models\Event;
use Illuminate\Http\Request;

class EventPersistence
{
    /**
     * Map validated request data to Event fillable attributes.
     *
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    public static function eventAttributes(array $validated): array
    {
        $data = $validated;

        foreach ([
            ...EventCompetitionSections::sportRequestKeys(),
            ...EventCompetitionSections::culturalRequestKeys(),
        ] as $key) {
            unset($data[$key]);
        }

        if (($data['category'] ?? null) !== 'competition') {
            $data['competition_kind'] = null;
        } else {
            $data['registration_deadline'] = null;
        }

        unset($data['restrict_departments']);

        if (empty($data['allowed_departments'])) {
            $data['allowed_departments'] = null;
        } else {
            $data['allowed_departments'] = array_values(array_unique($data['allowed_departments']));
        }

        if (array_key_exists('fee', $data) && ($data['fee'] === '' || $data['fee'] === null)) {
            $data['fee'] = null;
        }

        return $data;
    }

    /**
     * Persist an uploaded banner image and return its storage path.
     */
    public static function storeBannerImage(Request $request): ?string
    {
        if (! $request->hasFile('banner_image')) {
            return null;
        }

        return $request->file('banner_image')->store('event-banners', 'public');
    }

    /**
     * Sync one or more sport event records for an event.
     *
     * @param  array<string, mixed>  $validated
     */
    public static function syncSportEvents(Event $event, array $validated): void
    {
        $includesSports = EventCompetitionSections::includesSports(
            $validated['category'] ?? null,
            $validated['competition_kind'] ?? null,
        );

        if (! $includesSports) {
            $event->sportEvents()->delete();

            return;
        }

        $keptIds = [];

        foreach (array_values($validated['sports'] ?? []) as $sportData) {
            $attributes = [
                'sport_type' => $sportData['sport_type'],
                'format' => $sportData['format'],
                'sport_venue' => $sportData['sport_venue'] ?? null,
                'schedule' => $sportData['schedule'] ?? null,
                'officials' => $sportData['officials'] ?? null,
                'bracket_format' => $sportData['bracket_format'] ?? null,
            ];

            $existingId = $sportData['id'] ?? null;

            if ($existingId !== null) {
                $existing = $event->sportEvents()->whereKey($existingId)->first();

                if ($existing !== null) {
                    $existing->update($attributes);
                    $keptIds[] = $existing->id;

                    continue;
                }
            }

            $created = $event->sportEvents()->create($attributes);
            $keptIds[] = $created->id;
        }

        $event->sportEvents()
            ->when(
                $keptIds !== [],
                fn ($query) => $query->whereNotIn('id', $keptIds),
                fn ($query) => $query,
            )
            ->delete();
    }

    /**
     * Sync one or more cultural event records for an event.
     *
     * @param  array<string, mixed>  $validated
     */
    public static function syncCulturalEvents(Event $event, array $validated): void
    {
        $includesCultural = EventCompetitionSections::includesCultural(
            $validated['category'] ?? null,
            $validated['competition_kind'] ?? null,
        );

        if (! $includesCultural) {
            $event->culturalEvents()->delete();

            return;
        }

        $keptIds = [];

        foreach (array_values($validated['culturals'] ?? []) as $culturalData) {
            $attributes = [
                'cultural_type' => $culturalData['cultural_type'],
                'venue' => $culturalData['venue'] ?? null,
                'schedule' => $culturalData['schedule'] ?? null,
            ];

            $existingId = $culturalData['id'] ?? null;

            if ($existingId !== null) {
                $existing = $event->culturalEvents()->whereKey($existingId)->first();

                if ($existing !== null) {
                    $existing->update($attributes);
                    $keptIds[] = $existing->id;

                    continue;
                }
            }

            $created = $event->culturalEvents()->create($attributes);
            $keptIds[] = $created->id;
        }

        $event->culturalEvents()
            ->when(
                $keptIds !== [],
                fn ($query) => $query->whereNotIn('id', $keptIds),
                fn ($query) => $query,
            )
            ->delete();
    }

    /**
     * Apply sport and cultural section sync for the validated payload.
     *
     * @param  array<string, mixed>  $validated
     */
    public static function syncCompetitionSections(Event $event, array $validated): void
    {
        self::syncSportEvents($event, $validated);
        self::syncCulturalEvents($event, $validated);
    }
}
