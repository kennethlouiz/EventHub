<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\Event;
use App\Models\SportEvent;
use App\Rules\ImageUpload;
use App\Support\AcademicCatalog;
use App\Support\CompetitionConfigurationRules;
use App\Support\CspcIntramuralsRules;
use App\Support\EventCollaboration;
use App\Support\EventCompetitionSections;
use App\Support\EventSchedule;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use App\Support\SwissConfiguration;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateCompetitionRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    protected function prepareForValidation(): void
    {
        $this->merge([
            'category' => 'competition',
        ]);

        $input = EventCompetitionSections::stripInactiveInput($this->all());
        unset($input['registration_deadline']);

        if (($input['competition_kind'] ?? null) === 'custom') {
            $input['competition_ruleset'] = null;
            $input['overall_scoring_mode'] = null;
            unset($input['selected_sports'], $input['selected_culturals'], $input['enforce_template_selection']);
        }

        $this->replace(CompetitionConfigurationRules::decodeSwissInput($input));
        EventSchedule::prepare($this);
    }

    protected function getValidatorInstance(): \Illuminate\Contracts\Validation\Validator
    {
        EventCollaboration::prepare($this);
        $validator = parent::getValidatorInstance();
        $validator->addRules(EventCollaboration::rules());
        $validator->after(fn (Validator $validator) => EventCollaboration::validateAssignments($this, $validator));
        $validator->addRules(EventSchedule::rules());
        $validator->after(fn (Validator $validator) => EventSchedule::validate($this, $validator));

        return $validator;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        if ($this->eventHasConcluded()) {
            return [
                'start_datetime' => ['required', 'date', 'after_or_equal:'.now()->subMinutes(5)->toDateTimeString()],
                'end_datetime' => ['required', 'date', 'after:start_datetime'],
                'venue' => ['nullable', 'string', 'max:255'],
                'location_url' => ['nullable', 'url', 'max:2048'],
            ];
        }

        $competitionKind = $this->input('competition_kind');
        $includesSports = EventCompetitionSections::includesSports('competition', $competitionKind);
        $includesCultural = EventCompetitionSections::includesCultural('competition', $competitionKind);
        $includesCustom = EventCompetitionSections::includesCustom('competition', $competitionKind);
        $isSiklab = $this->input('competition_ruleset') === Event::RULESET_CSPC_INTRAMURALS_2025;
        $organizationId = app(OrganizationContext::class)->organization()->id;
        $event = $this->route('event');
        $excludedOrganizationIds = $event instanceof Event
            && $event->organization_id === $organizationId
            ? [$organizationId]
            : [];

        $rules = [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category' => ['required', 'string', Rule::in(['competition'])],
            'competition_kind' => ['required', Rule::in(StoreEventRequest::COMPETITION_KINDS)],
            'competition_ruleset' => ['nullable', 'string', Rule::in(Event::COMPETITION_RULESETS)],
            'overall_scoring_mode' => ['nullable', 'string', Rule::in(Event::OVERALL_SCORING_MODES)],
            'enforce_template_selection' => ['sometimes', 'boolean'],
            'venue' => ['nullable', 'string', 'max:255'],
            'location_url' => ['nullable', 'url', 'max:2048'],
            'start_datetime' => ['required', 'date'],
            'end_datetime' => ['required', 'date', 'after:start_datetime'],
            'registration_deadline' => ['prohibited'],
            'max_participants' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'status' => ['sometimes', 'string'],
            'is_published' => ['sometimes', 'boolean'],
            'is_featured' => ['boolean'],
            'attendance_required' => ['boolean'],
            'fee' => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            'fee_exempted_departments' => ['nullable', 'array'],
            'fee_exempted_departments.*' => ['string', Rule::in(app(AcademicCatalog::class)->eventCodes($this, 'fee_exempted_departments', false))],
            'fee_exempted_programs' => ['nullable', 'array'],
            'fee_exempted_programs.*' => ['string', Rule::in(app(AcademicCatalog::class)->eventCodes($this, 'fee_exempted_programs', true))],
            'banner_image' => ['nullable', new ImageUpload, 'max:4096'],
            'collaborator_ids' => ['sometimes', 'array', 'max:20'],
            'collaborator_ids.*' => [
                'integer',
                'distinct',
                Rule::exists('organizations', 'id')->where(
                    fn ($query) => $query->where('status', 'approved'),
                ),
                Rule::notIn($excludedOrganizationIds),
            ],
            'restrict_departments' => ['boolean'],
            'allowed_departments' => [
                'nullable',
                'array',
                Rule::requiredIf(fn () => $this->boolean('restrict_departments')),
                Rule::when($this->boolean('restrict_departments'), ['min:1']),
            ],
            'allowed_departments.*' => ['string', Rule::in(app(AcademicCatalog::class)->eventCodes($this, 'allowed_departments', false))],
            'allowed_programs' => ['nullable', 'array'],
            'allowed_programs.*' => ['string', Rule::in(app(AcademicCatalog::class)->eventCodes($this, 'allowed_programs', true))],
        ];

        foreach (EventCompetitionSections::sportRequestKeys() as $key) {
            $rules[$key] = ['prohibited'];
        }

        foreach (EventCompetitionSections::culturalRequestKeys() as $key) {
            $rules[$key] = ['prohibited'];
        }

        $rules['declared_teams'] = ['nullable', 'array'];
        $rules['declared_teams.*'] = ['nullable'];

        if ($includesSports) {
            $officialSportTypes = array_column(CspcIntramuralsRules::getOfficialSportsTemplates(), 'sport_type');
            $requireSelectedSports = $isSiklab && ($this->has('selected_sports') || $this->boolean('enforce_template_selection'));
            $rules['selected_sports'] = [
                $requireSelectedSports ? 'required' : 'nullable',
                'array',
                ...($requireSelectedSports ? ['min:1'] : []),
                'max:50',
            ];
            $rules['selected_sports.*'] = ['required', 'string', 'distinct', Rule::in($officialSportTypes)];

            $rules['sports'] = ['nullable', 'array', 'max:50'];
            $rules['sports.*.id'] = ['nullable', 'integer'];
            $rules['sports.*.sport_type'] = ['required', 'string', Rule::in(StoreEventRequest::allSportTypes()), 'distinct'];
            $rules['sports.*.format'] = ['required', Rule::in(StoreEventRequest::SPORT_FORMATS)];
            $rules['sports.*.sport_venue'] = ['nullable', 'string', 'max:255'];
            $rules['sports.*.schedule'] = ['nullable', 'string', 'max:5000'];
            $rules['sports.*.officials'] = ['nullable', 'string', 'max:5000'];
            $rules['sports.*.bracket_format'] = ['nullable', Rule::in(StoreEventRequest::BRACKET_FORMATS)];
            $rules['sports.*.has_third_place_match'] = ['sometimes', 'boolean'];
            $rules['sports.*.allow_draws'] = ['sometimes', 'boolean'];
            $rules['sports.*.win_points'] = ['sometimes', 'integer', 'min:0', 'max:100'];
            $rules['sports.*.draw_points'] = ['sometimes', 'integer', 'min:0', 'max:100'];
            $rules['sports.*.loss_points'] = ['sometimes', 'integer', 'min:0', 'max:100'];
            $rules['sports.*.tie_breakers'] = ['sometimes', 'array', 'min:1', 'max:5'];
            $rules['sports.*.playoff_format'] = ['nullable', Rule::in(StoreEventRequest::PLAYOFF_FORMATS)];
            $rules['sports.*.playoff_qualifiers'] = ['nullable', 'integer', Rule::in([2, 4, 8, 16, 32, 64])];
            $rules['sports.*.schedule_start_time'] = ['nullable', 'date_format:H:i'];
            $rules['sports.*.schedule_end_time'] = ['nullable', 'date_format:H:i'];
            $rules['sports.*.match_duration_minutes'] = ['sometimes', 'integer', 'min:15', 'max:480'];
            $rules['sports.*.minimum_rest_minutes'] = ['sometimes', 'integer', 'min:0', 'max:1440'];
            $rules['sports.*.schedule_venues'] = ['nullable', 'array', 'max:10'];

            $sports = $this->input('sports');
            if (is_array($sports)) {
                foreach ($sports as $index => $sport) {
                    $rules["sports.{$index}.tie_breakers.*"] = ['string', 'distinct', Rule::in(SportEvent::TIE_BREAKERS)];
                    $rules["sports.{$index}.schedule_venues.*"] = ['string', 'distinct', 'max:255'];
                }
            }
        }

        if ($includesCultural) {
            $officialCulturalTypes = array_column(CspcIntramuralsRules::getOfficialCulturalTemplates(), 'cultural_type');
            $requireSelectedCulturals = $isSiklab && ($this->has('selected_culturals') || $this->boolean('enforce_template_selection'));
            $rules['selected_culturals'] = [
                $requireSelectedCulturals ? 'required' : 'nullable',
                'array',
                ...($requireSelectedCulturals ? ['min:1'] : []),
                'max:50',
            ];
            $rules['selected_culturals.*'] = ['required', 'string', 'distinct', Rule::in($officialCulturalTypes)];

            $rules['culturals'] = ['nullable', 'array', 'max:50'];
            $rules['culturals.*.id'] = ['nullable', 'integer'];
            $rules['culturals.*.cultural_type'] = ['required', 'string', Rule::in(StoreEventRequest::allCulturalTypes()), 'distinct'];
            $rules['culturals.*.venue'] = ['nullable', 'string', 'max:255'];
            $rules['culturals.*.schedule'] = ['nullable', 'string', 'max:5000'];
        }

        if ($includesCustom) {
            $rules['culturals'] = ['required', 'array', 'min:1', 'max:50'];
            $rules['culturals.*.id'] = ['nullable', 'integer'];
            $rules['culturals.*.cultural_type'] = ['required', 'string', 'max:255', 'distinct'];
            $rules['culturals.*.competition_format'] = ['sometimes', Rule::in(['judged', 'swiss'])];
            $rules['culturals.*.swiss'] = ['sometimes', 'array'];
            $rules['culturals.*.rules_guidelines'] = ['required', 'string', 'max:10000'];

            $rules['culturals.*.venue'] = ['nullable', 'string', 'max:255'];
            $rules['culturals.*.schedule'] = ['nullable', 'string', 'max:5000'];

            $culturals = $this->input('culturals');
            if (is_array($culturals)) {
                foreach ($culturals as $index => $cultural) {
                    $existing = isset($cultural['id']) && $this->route('event') instanceof Event
                        ? $this->route('event')->culturalEvents()->find($cultural['id']) : null;
                    $format = $cultural['competition_format'] ?? $existing?->competition_format ?? 'judged';
                    if ($format === 'swiss') {
                        $rules["culturals.{$index}.swiss"] = [$existing?->isSwiss() ? 'sometimes' : 'required', 'array'];
                        if (isset($cultural['swiss'])) {
                            $rules = array_replace($rules, SwissConfiguration::rules("culturals.{$index}.swiss."));
                        }
                        $rules["culturals.{$index}.max_slots"] = ['nullable'];
                        $rules["culturals.{$index}.rubrics"] = ['nullable', 'array'];
                    } else {
                        $rules["culturals.{$index}.max_slots"] = ['required', 'integer', 'min:1', 'max:500'];
                        $rules["culturals.{$index}.rubrics"] = ['required', 'array', 'min:1', 'max:20'];
                        $rules["culturals.{$index}.rubrics.*.name"] = ['required', 'string', 'max:255', 'distinct'];
                        $rules["culturals.{$index}.rubrics.*.weight"] = ['required', 'numeric', 'min:1', 'max:100'];
                    }
                }
            }
        }

        $rules = CompetitionConfigurationRules::extend($this, $rules);
        if ($event instanceof Event && ! EventCollaboration::allows($event, OfficerDuties::SPORTS)) {
            foreach (['sports', 'culturals'] as $key) {
                $rules[$key] = ['sometimes', ...$rules[$key]];
            }
        }

        return $rules;
    }

    /**
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $this->validateModeNarrowing($validator);

                if (! $validator->errors()->has('venue') && ! $validator->errors()->has('start_datetime') && ! $validator->errors()->has('end_datetime')) {
                    $event = $this->route('event');
                    $ignoreEventId = $event instanceof Event ? $event->id : null;
                    $venue = $this->has('venue') ? $this->input('venue') : ($event instanceof Event ? $event->venue : null);

                    $conflict = EventSchedule::venueConflict($this, $ignoreEventId);

                    if ($conflict['has_conflict']) {
                        $validator->errors()->add('venue', $conflict['message']);
                    }
                }

                if ($this->eventHasConcluded()) {
                    return;
                }

                foreach ($this->input('sports', []) as $index => $sport) {
                    $playoffFormat = $sport['playoff_format'] ?? 'none';
                    $tieBreakers = $sport['tie_breakers'] ?? [];

                    if (
                        in_array('organizer_decision', $tieBreakers, true)
                        && end($tieBreakers) !== 'organizer_decision'
                    ) {
                        $validator->errors()->add(
                            "sports.{$index}.tie_breakers",
                            'Organizer decision must be the final tie-breaker.',
                        );
                    }

                    if (
                        ! empty($sport['schedule_start_time'])
                        && ! empty($sport['schedule_end_time'])
                        && $sport['schedule_end_time'] <= $sport['schedule_start_time']
                    ) {
                        $validator->errors()->add(
                            "sports.{$index}.schedule_end_time",
                            'The daily schedule end time must be after the start time.',
                        );
                    }

                    if ($playoffFormat === 'none') {
                        continue;
                    }

                    if (($sport['bracket_format'] ?? null) !== 'round_robin') {
                        $validator->errors()->add(
                            "sports.{$index}.playoff_format",
                            'Playoffs are available only after round-robin competitions.',
                        );
                    }

                    if (empty($sport['playoff_qualifiers'])) {
                        $validator->errors()->add(
                            "sports.{$index}.playoff_qualifiers",
                            'Select how many participants qualify for the playoffs.',
                        );
                    }
                }
            },
        ];
    }

    private function eventHasConcluded(): bool
    {
        $event = $this->route('event');

        return $event instanceof Event && $event->hasConcluded();
    }

    /**
     * Block removing the sports or cultural side of a competition that already holds results or rosters.
     */
    private function validateModeNarrowing(Validator $validator): void
    {
        $event = $this->route('event');

        if (! $event instanceof Event) {
            return;
        }

        $kind = $this->input('competition_kind');

        if (! EventCompetitionSections::includesSports('competition', $kind)) {
            $hasSportData = $event->sportEvents()
                ->where(fn ($query) => $query
                    ->whereHas('matches')
                    ->orWhereHas('teams.memberships'))
                ->exists();

            if ($hasSportData) {
                $validator->errors()->add(
                    'competition_kind',
                    'Sports cannot be removed because matches or rosters already exist. Remove that data first.',
                );
            }
        }

        if (! EventCompetitionSections::includesCultural('competition', $kind)
            && ! EventCompetitionSections::includesCustom('competition', $kind)) {
            $hasCulturalData = $event->culturalEvents()
                ->whereHas('entries', fn ($query) => $query
                    ->where(fn ($inner) => $inner
                        ->whereHas('scores')
                        ->orWhereHas('students')
                        ->orWhereNotNull('rank')
                        ->orWhereNotNull('quiz_scores')))
                ->exists();

            if ($hasCulturalData) {
                $validator->errors()->add(
                    'competition_kind',
                    'Cultural events cannot be removed because entries or results already exist. Remove that data first.',
                );
            }
        }
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'start_datetime.after_or_equal' => 'The event start date and time cannot be in the past.',
            'start_datetime.after' => 'The event start date and time cannot be in the past.',
            'end_datetime.after' => 'The event end date and time must be after the start date and time.',
        ];
    }
}
