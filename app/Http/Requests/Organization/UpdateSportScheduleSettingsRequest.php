<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateSportScheduleSettingsRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    protected function prepareForValidation(): void
    {
        $venues = $this->input('schedule_venues');

        if (is_array($venues)) {
            $this->merge([
                'schedule_venues' => array_values(array_filter(
                    array_map(fn (mixed $venue): mixed => is_string($venue) ? trim($venue) : $venue, $venues),
                    fn (mixed $venue): bool => is_string($venue) && $venue !== '',
                )),
            ]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'schedule_start_time' => ['required', 'date_format:H:i'],
            'schedule_end_time' => ['required', 'date_format:H:i', 'after:schedule_start_time'],
            'match_duration_minutes' => ['required', 'integer', 'min:15', 'max:480'],
            'minimum_rest_minutes' => ['required', 'integer', 'min:0', 'max:1440'],
            'schedule_venues' => ['nullable', 'array', 'max:10'],
            'schedule_venues.*' => ['string', 'distinct', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'schedule_end_time.after' => 'The daily schedule end time must be after the start time.',
        ];
    }
}
