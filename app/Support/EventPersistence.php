<?php

namespace App\Support;

use App\Models\Event;
use App\Models\SportEvent;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Prepare event attributes, uploads and nested competition persistence.
 *
 * Used by event/sport controllers after Form Request validation. Methods may
 * write disks or mutate related rows; callers own authorization and transaction
 * boundaries. Upload side effects are not rolled back by DB transactions.
 */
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
        if (! EventCompetitionSections::includesSports($data['category'] ?? null, $data['competition_kind'] ?? null)) {
            $data['games_start_date'] = null;
        }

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
        unset($data['collaborator_duties']);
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
        $includes = EventCompetitionSections::includesSports($validated['category'] ?? null, $validated['competition_kind'] ?? null);
        $keptIds = [];
        foreach ($includes ? array_values($validated['sports'] ?? []) : [] as $index => $sportData) {
            $existing = isset($sportData['id']) ? $event->sportEvents()->lockForUpdate()->find($sportData['id']) : null;
            if (isset($sportData['id']) && $existing === null) {
                throw ValidationException::withMessages(["sports.$index.id" => 'This activity does not belong to this competition.']);
            }
            $bracket = array_key_exists('bracket_format', $sportData) ? $sportData['bracket_format'] : $existing?->bracket_format;
            $swiss = $bracket === 'swiss';
            $tournament = $existing?->swissTournament;
            if ($existing !== null && $swiss !== $existing->isSwiss()
                && (($tournament?->hasRecords() ?? false) || $existing->teams()->exists() || $existing->matches()->exists())) {
                throw ValidationException::withMessages(["sports.$index.bracket_format" => 'The format cannot change while player, team, or match records exist.']);
            }
            $isChessTeam = CspcIntramuralsRules::isChessTeamEvent($sportData['sport_type'] ?? null, $sportData['format'] ?? 'team');
            $attributes = [
                'sport_type' => $sportData['sport_type'], 'format' => $swiss ? 'individual' : $sportData['format'],
                'sport_venue' => $sportData['sport_venue'] ?? null, 'schedule' => $sportData['schedule'] ?? null,
                'officials' => $sportData['officials'] ?? null, 'bracket_format' => $bracket,
                'rules_guidelines' => $swiss && $existing !== null ? $existing->rules_guidelines : ($sportData['rules_guidelines'] ?? $existing?->rules_guidelines),
                'has_third_place_match' => $swiss ? false : (bool) ($sportData['has_third_place_match'] ?? false),
                'allow_draws' => (bool) ($sportData['allow_draws'] ?? true),
                'win_points' => (int) ($sportData['win_points'] ?? ($isChessTeam ? 2 : 3)),
                'draw_points' => (int) ($sportData['draw_points'] ?? 1), 'loss_points' => (int) ($sportData['loss_points'] ?? 0),
                'tie_breakers' => array_values($sportData['tie_breakers'] ?? ($isChessTeam ? CspcIntramuralsRules::CHESS_TIE_BREAKERS : SportEvent::TIE_BREAKERS)),
                'playoff_format' => $swiss ? 'none' : ($sportData['playoff_format'] ?? 'none'),
                'playoff_qualifiers' => $swiss ? null : ($sportData['playoff_qualifiers'] ?? null),
                'schedule_start_time' => $sportData['schedule_start_time'] ?? null, 'schedule_end_time' => $sportData['schedule_end_time'] ?? null,
                'match_duration_minutes' => (int) ($sportData['match_duration_minutes'] ?? 60),
                'minimum_rest_minutes' => (int) ($sportData['minimum_rest_minutes'] ?? 30),
                'schedule_venues' => array_values(array_filter($sportData['schedule_venues'] ?? [], fn (mixed $venue): bool => is_string($venue) && trim($venue) !== '')),
            ];
            if (array_key_exists('placement_points', $sportData)) {
                $attributes['placement_points'] = $sportData['placement_points'] === null ? null : array_map('intval', $sportData['placement_points']);
            }
            if ($existing !== null) {
                $existing->update($attributes);
                $sport = $existing;
            } else {
                $sport = $event->sportEvents()->create($attributes);
            }
            if ($swiss && (isset($sportData['swiss']) || $tournament === null || (isset($sportData['rules_guidelines']) && $sportData['rules_guidelines'] !== $sport->rules_guidelines))) {
                try {
                    app(SwissTournamentService::class)->configure($sport, [...($sportData['swiss'] ?? []), 'rules_guidelines' => $sportData['rules_guidelines'] ?? $sport->rules_guidelines], $sportData['swiss']['revision'] ?? null);
                } catch (ValidationException $exception) {
                    throw ValidationException::withMessages(collect($exception->errors())->mapWithKeys(fn ($messages, $key) => ["sports.$index.$key" => $messages])->all());
                }
            } elseif (! $swiss && $tournament !== null) {
                $tournament->delete();
            }
            $keptIds[] = $sport->id;
        }
        foreach ($event->sportEvents()->whereNotIn('id', $keptIds)->get() as $sport) {
            if ($event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025 && $sport->matches()->exists()) {
                throw ValidationException::withMessages(['selected_sports' => 'An activity with matches cannot be deselected.']);
            }
            if ($sport->swissTournament?->hasRecords()) {
                throw ValidationException::withMessages(['sports' => 'Activities with Swiss players or rounds cannot be removed.']);
            }
            $sport->delete();
        }
    }

    /**
     * Sync one or more cultural event records for an event.
     *
     * @param  array<string, mixed>  $validated
     */
    public static function syncCulturalEvents(Event $event, array $validated): void
    {
        $includes = EventCompetitionSections::includesCultural($validated['category'] ?? null, $validated['competition_kind'] ?? null)
            || EventCompetitionSections::includesCustom($validated['category'] ?? null, $validated['competition_kind'] ?? null);
        $keptIds = [];
        foreach ($includes ? array_values($validated['culturals'] ?? []) : [] as $index => $data) {
            $existing = isset($data['id']) ? $event->culturalEvents()->lockForUpdate()->find($data['id']) : null;
            if (isset($data['id']) && $existing === null) {
                throw ValidationException::withMessages(["culturals.$index.id" => 'This category does not belong to this event.']);
            }
            $format = $data['competition_format'] ?? $existing?->competition_format ?? 'judged';
            $tournament = $existing?->swissTournament;
            if ($format === 'swiss' && ! $existing?->isSwiss()) {
                throw ValidationException::withMessages(["culturals.$index.competition_format" => 'New Swiss tournaments belong to selected Chess activities, not Free Form categories.']);
            }
            if ($format === 'swiss' && $event->competition_kind !== 'custom') {
                throw ValidationException::withMessages(['competition_kind' => 'Swiss categories must remain in a custom competition.']);
            }
            if ($existing !== null && $format !== ($existing->competition_format ?? 'judged')
                && (($tournament?->hasRecords() ?? false) || $existing->entries()->exists())) {
                throw ValidationException::withMessages(["culturals.$index.competition_format" => 'A category with tournament or judged entry records cannot change format.']);
            }
            $attributes = [
                'competition_format' => $format,
                'cultural_type' => trim($data['cultural_type']),
                'venue' => $data['venue'] ?? null, 'schedule' => $data['schedule'] ?? null,
                'max_slots' => $format === 'swiss' ? null : ($data['max_slots'] ?? null),
                'rules_guidelines' => $format === 'swiss' && $existing !== null ? $existing->rules_guidelines : trim($data['rules_guidelines'] ?? ''),
                'rubrics' => $format === 'swiss' || empty($data['rubrics']) ? null : array_values(array_map(fn (array $rubric) => ['name' => trim($rubric['name']), 'weight' => (float) $rubric['weight']], $data['rubrics'])),
            ];
            if (array_key_exists('placement_points', $data)) {
                $attributes['placement_points'] = $data['placement_points'] === null ? null : array_map('intval', $data['placement_points']);
            }
            if ($existing !== null) {
                $existing->update($attributes);
                $category = $existing;
            } else {
                $category = $event->culturalEvents()->create($attributes);
            }
            if ($format === 'swiss' && (isset($data['swiss']) || $tournament === null || $attributes['rules_guidelines'] !== trim($data['rules_guidelines'] ?? ''))) {
                try {
                    app(SwissTournamentService::class)->configure($category, [...($data['swiss'] ?? []), 'rules_guidelines' => trim($data['rules_guidelines'] ?? '')], $data['swiss']['revision'] ?? null);
                } catch (ValidationException $exception) {
                    throw ValidationException::withMessages(
                        collect($exception->errors())->mapWithKeys(fn ($messages, $key) => ["culturals.$index.$key" => $messages])->all(),
                    );
                }
            } elseif ($format === 'judged' && $tournament !== null) {
                $tournament->delete();
            }
            $keptIds[] = $category->id;
        }
        $removed = $event->culturalEvents()->whereNotIn('id', $keptIds)->get();
        foreach ($removed as $category) {
            if ($event->competition_ruleset === Event::RULESET_CSPC_INTRAMURALS_2025 && $category->entries()->exists()) {
                throw ValidationException::withMessages(['selected_culturals' => 'An activity with entries cannot be deselected.']);
            }
            if ($category->swissTournament?->hasRecords()) {
                throw ValidationException::withMessages(['culturals' => 'Categories with Swiss players or rounds cannot be removed.']);
            }
            $category->delete();
        }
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
