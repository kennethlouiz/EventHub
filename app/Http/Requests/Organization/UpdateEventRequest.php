<?php

namespace App\Http\Requests\Organization;

use App\Support\Departments;
use App\Support\EventCompetitionSections;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('organization') !== null;
    }

    protected function prepareForValidation(): void
    {
        $this->replace(EventCompetitionSections::stripInactiveInput($this->all()));
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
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
            'status' => ['required', Rule::in(StoreEventRequest::STATUSES)],
            'is_featured' => ['boolean'],
            'attendance_required' => ['boolean'],
            'fee' => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            'banner_image' => ['nullable', 'image', 'max:4096'],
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
}
