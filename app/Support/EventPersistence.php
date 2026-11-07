<?php

namespace App\Support;

use App\Models\Event;
use App\Models\SportEvent;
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
            $data['competition_ruleset'] = null;
            $data['overall_scoring_mode'] = null;
        } else {
            $data['registration_deadline'] = null;
            if (($data['competition_kind'] ?? null) === 'custom') {
                $data['competition_ruleset'] = null;
                $data['overall_scoring_mode'] = null;
            }
        }

        unset($data['restrict_departments']);
        unset($data['collaborator_ids']);
        unset($data['is_published']);
        unset($data['selected_sports']);
        unset($data['selected_culturals']);
        unset($data['enforce_template_selection']);

        if (empty($data['allowed_departments'])) {
            $data['allowed_departments'] = null;
            $data['allowed_programs'] = null;
        } else {
            $data['allowed_departments'] = array_values(array_unique($data['allowed_departments']));
            if (empty($data['allowed_programs'])) {
                $data['allowed_programs'] = null;
            } else {
                $data['allowed_programs'] = array_values(array_unique($data['allowed_programs']));
            }
        }

        if (array_key_exists('fee', $data) && ($data['fee'] === '' || $data['fee'] === null || (float) $data['fee'] <= 0)) {
            $data['fee'] = null;
            $data['fee_exempted_departments'] = null;
            $data['fee_exempted_programs'] = null;
        } else {
            if (! empty($data['allowed_departments']) || empty($data['fee_exempted_departments'])) {
                $data['fee_exempted_departments'] = null;
                $data['fee_exempted_programs'] = null;
            } else {
                $data['fee_exempted_departments'] = array_values(array_unique($data['fee_exempted_departments']));
                if (empty($data['fee_exempted_programs'])) {
                    $data['fee_exempted_programs'] = null;
                } else {
                    $data['fee_exempted_programs'] = array_values(array_unique($data['fee_exempted_programs']));
                }
            }
        }

        return $data;
    }

    /**
     * Synchronize registration fee waivers for an event according to its current fee and exemption rules.
     */
    public static function syncRegistrationFeeWaivers(Event $event): void
    {
        $hasFee = $event->hasFee();

        $registrations = $event->registrations()
            ->whereHas('student')
            ->with('student')
            ->get();

        foreach ($registrations as $registration) {
            if ($registration->student === null) {
                continue;
            }

            $isExempt = $hasFee && $event->isStudentFeeExempt($registration->student);

            if ($isExempt && $registration->payment_status !== 'paid' && $registration->payment_status !== 'waived') {
                $registration->update([
                    'payment_status' => 'waived',
                    'payment_remarks' => $registration->payment_remarks ?: 'Fee Exempted (Department/Program Exemption)',
                ]);
            } elseif (! $isExempt && $registration->payment_status === 'waived' && $registration->payment_remarks === 'Fee Exempted (Department/Program Exemption)') {
                $registration->update([
                    'payment_status' => $hasFee ? 'unpaid' : null,
                    'payment_remarks' => null,
                ]);
            }
        }
    }

    /**
     * Apply organization-controlled draft and publishing state.
     *
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    public static function withOrganizationPublicationStatus(array $data, array $validated, ?Event $event = null): array
    {
        if ($event !== null && ! in_array($event->status, ['draft', 'published'], true)) {
            return $data;
        }

        $isPublished = array_key_exists('is_published', $validated)
            ? (bool) $validated['is_published']
            : (($validated['status'] ?? 'draft') !== 'draft');
        $data['status'] = $isPublished ? 'published' : 'draft';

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
     * Persist an uploaded certificate background and return its storage path.
     */
    public static function storeCertificateTemplate(Request $request): ?string
    {
        if (! $request->hasFile('certificate_template')) {
            return null;
        }

        return $request->file('certificate_template')->store('certificate-templates', 'public');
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
            $isChessTeam = CspcIntramuralsRules::isChessTeamEvent(
                $sportData['sport_type'] ?? null,
                $sportData['format'] ?? 'team',
            );
            $attributes = [
                'sport_type' => $sportData['sport_type'],
                'format' => $sportData['format'],
                'sport_venue' => $sportData['sport_venue'] ?? null,
                'schedule' => $sportData['schedule'] ?? null,
                'officials' => $sportData['officials'] ?? null,
                'bracket_format' => $sportData['bracket_format'] ?? null,
                'has_third_place_match' => (bool) ($sportData['has_third_place_match'] ?? false),
                'allow_draws' => (bool) ($sportData['allow_draws'] ?? true),
                'win_points' => (int) ($sportData['win_points'] ?? ($isChessTeam ? 2 : 3)),
                'draw_points' => (int) ($sportData['draw_points'] ?? 1),
                'loss_points' => (int) ($sportData['loss_points'] ?? 0),
                'tie_breakers' => array_values(
                    $sportData['tie_breakers'] ?? ($isChessTeam ? CspcIntramuralsRules::CHESS_TIE_BREAKERS : SportEvent::TIE_BREAKERS),
                ),
                'playoff_format' => $sportData['playoff_format'] ?? 'none',
                'playoff_qualifiers' => $sportData['playoff_qualifiers'] ?? null,
                'schedule_start_time' => $sportData['schedule_start_time'] ?? null,
                'schedule_end_time' => $sportData['schedule_end_time'] ?? null,
                'match_duration_minutes' => (int) ($sportData['match_duration_minutes'] ?? 60),
                'minimum_rest_minutes' => (int) ($sportData['minimum_rest_minutes'] ?? 30),
                'schedule_venues' => array_values(array_filter(
                    $sportData['schedule_venues'] ?? [],
                    fn (mixed $venue): bool => is_string($venue) && trim($venue) !== '',
                )),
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
        $category = $validated['category'] ?? null;
        $competitionKind = $validated['competition_kind'] ?? null;

        $includesCultural = EventCompetitionSections::includesCultural($category, $competitionKind)
            || EventCompetitionSections::includesCustom($category, $competitionKind);

        if (! $includesCultural) {
            $event->culturalEvents()->delete();

            return;
        }

        $keptIds = [];

        foreach (array_values($validated['culturals'] ?? []) as $culturalData) {
            $rubrics = null;
            if (! empty($culturalData['rubrics']) && is_array($culturalData['rubrics'])) {
                $rubrics = array_values(array_map(fn (array $rubric) => [
                    'name' => trim((string) ($rubric['name'] ?? '')),
                    'weight' => (float) ($rubric['weight'] ?? 0),
                ], $culturalData['rubrics']));
            }

            $attributes = [
                'cultural_type' => trim((string) $culturalData['cultural_type']),
                'venue' => $culturalData['venue'] ?? null,
                'schedule' => $culturalData['schedule'] ?? null,
                'max_slots' => isset($culturalData['max_slots']) && $culturalData['max_slots'] !== ''
                    ? (int) $culturalData['max_slots']
                    : null,
                'rules_guidelines' => isset($culturalData['rules_guidelines']) && trim((string) $culturalData['rules_guidelines']) !== ''
                    ? trim((string) $culturalData['rules_guidelines'])
                    : null,
                'rubrics' => $rubrics,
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
        if (isset($validated['declared_teams']) && is_array($validated['declared_teams'])) {
            $event->syncDeclaredTeams($validated['declared_teams']);
        }

        self::syncSportEvents($event, $validated);
        self::syncCulturalEvents($event, $validated);

        if ($event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025) {
            $selectedSports = isset($validated['selected_sports']) && is_array($validated['selected_sports'])
                ? array_values($validated['selected_sports'])
                : null;
            $selectedCulturals = isset($validated['selected_culturals']) && is_array($validated['selected_culturals'])
                ? array_values($validated['selected_culturals'])
                : null;

            $event->provisionOfficialTemplates(
                $validated['competition_kind'] ?? $event->competition_kind,
                $selectedSports,
                $selectedCulturals,
            );
        }

        app(DeclaredTeamRosterService::class)->provisionForEvent($event);
    }
}
