<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\Event;
use App\Support\Departments;
use App\Support\EventCompetitionSections;
use App\Support\OrganizationContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEventRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    protected function prepareForValidation(): void
    {
        $this->replace(EventCompetitionSections::stripInactiveInput($this->all()));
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
            'max_participants' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'status' => ['sometimes', 'string'],
            'is_published' => ['sometimes', 'boolean'],
            'is_featured' => ['boolean'],
            'attendance_required' => ['boolean'],
            'fee' => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            'banner_image' => ['nullable', 'image', 'max:4096'],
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
            'allowed_departments.*' => ['string', Rule::in(Departments::CODES)],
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
}
