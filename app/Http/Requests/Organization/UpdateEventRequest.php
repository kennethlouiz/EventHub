<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\Event;
use App\Rules\ImageUpload;
use App\Support\AcademicCatalog;
use App\Support\EventCollaboration;
use App\Support\EventCompetitionSections;
use App\Support\EventSchedule;
use App\Support\OrganizationContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateEventRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    protected function prepareForValidation(): void
    {
        $this->replace(EventCompetitionSections::stripInactiveInput($this->all()));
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
                'start_datetime' => ['required', 'date'],
                'end_datetime' => ['required', 'date', 'after:start_datetime'],
                'venue' => ['nullable', 'string', 'max:255'],
                'location_url' => ['nullable', 'url', 'max:2048'],
            ];
        }

        $organizationId = app(OrganizationContext::class)->organization()->id;
        $event = $this->route('event');
        $excludedOrganizationIds = $event instanceof Event
            && $event->organization_id === $organizationId
            ? [$organizationId]
            : [];

        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category' => ['required', 'string', Rule::in(StoreEventRequest::CATEGORIES)],
            'competition_kind' => ['prohibited'],
            'venue' => ['nullable', 'string', 'max:255'],
            'location_url' => ['nullable', 'url', 'max:2048'],
            'start_datetime' => ['required', 'date'],
            'end_datetime' => ['required', 'date', 'after:start_datetime'],
            'registration_deadline' => ['nullable', 'date', 'before_or_equal:start_datetime'],
            'accepts_registrations' => ['nullable', 'boolean'],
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
            ...collect([
                ...EventCompetitionSections::sportRequestKeys(),
                ...EventCompetitionSections::culturalRequestKeys(),
            ])->mapWithKeys(fn (string $key) => [$key => ['prohibited']])->all(),
        ];
    }

    private function eventHasConcluded(): bool
    {
        $event = $this->route('event');

        return $event instanceof Event && $event->hasConcluded();
    }

    /**
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->has('venue') || $validator->errors()->has('start_datetime') || $validator->errors()->has('end_datetime')) {
                    return;
                }

                $event = $this->route('event');
                $ignoreEventId = $event instanceof Event ? $event->id : null;
                $venue = $this->has('venue') ? $this->input('venue') : ($event instanceof Event ? $event->venue : null);

                $conflict = EventSchedule::venueConflict($this, $ignoreEventId);

                if ($conflict['has_conflict']) {
                    $validator->errors()->add('venue', $conflict['message']);
                }
            },
        ];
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
            'registration_deadline.after_or_equal' => 'The registration deadline cannot be in the past.',
            'registration_deadline.before_or_equal' => 'The registration deadline must be before or on the event start date and time.',
        ];
    }
}
