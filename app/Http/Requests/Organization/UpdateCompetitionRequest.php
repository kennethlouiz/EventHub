<?php

namespace App\Http\Requests\Organization;

use App\Support\Departments;
use App\Support\EventCompetitionSections;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCompetitionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('organization') !== null;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'category' => 'competition',
        ]);

        $input = EventCompetitionSections::stripInactiveInput($this->all());
        unset($input['registration_deadline']);

        $this->replace($input);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $competitionKind = $this->input('competition_kind');
        $includesSports = EventCompetitionSections::includesSports('competition', $competitionKind);
        $includesCultural = EventCompetitionSections::includesCultural('competition', $competitionKind);

        $rules = [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category' => ['required', 'string', Rule::in(['competition'])],
            'competition_kind' => ['required', Rule::in(StoreEventRequest::COMPETITION_KINDS)],
            'venue' => ['nullable', 'string', 'max:255'],
            'location_url' => ['nullable', 'url', 'max:2048'],
            'start_datetime' => ['required', 'date'],
            'end_datetime' => ['required', 'date', 'after:start_datetime'],
            'registration_deadline' => ['prohibited'],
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
        ];

        foreach (EventCompetitionSections::sportRequestKeys() as $key) {
            $rules[$key] = ['prohibited'];
        }

        foreach (EventCompetitionSections::culturalRequestKeys() as $key) {
            $rules[$key] = ['prohibited'];
        }

        if ($includesSports) {
            $rules['sports'] = ['required', 'array', 'min:1', 'max:20'];
            $rules['sports.*.id'] = ['nullable', 'integer'];
            $rules['sports.*.sport_type'] = ['required', 'string', Rule::in(StoreEventRequest::SPORT_TYPES), 'distinct'];
            $rules['sports.*.format'] = ['required', Rule::in(StoreEventRequest::SPORT_FORMATS)];
            $rules['sports.*.sport_venue'] = ['nullable', 'string', 'max:255'];
            $rules['sports.*.schedule'] = ['nullable', 'string', 'max:5000'];
            $rules['sports.*.officials'] = ['nullable', 'string', 'max:5000'];
            $rules['sports.*.bracket_format'] = ['nullable', Rule::in(StoreEventRequest::BRACKET_FORMATS)];
        }

        if ($includesCultural) {
            $rules['culturals'] = ['required', 'array', 'min:1', 'max:20'];
            $rules['culturals.*.id'] = ['nullable', 'integer'];
            $rules['culturals.*.cultural_type'] = ['required', 'string', Rule::in(StoreEventRequest::CULTURAL_TYPES), 'distinct'];
            $rules['culturals.*.venue'] = ['nullable', 'string', 'max:255'];
            $rules['culturals.*.schedule'] = ['nullable', 'string', 'max:5000'];
        }

        return $rules;
    }
}
