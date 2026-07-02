<?php

namespace App\Http\Requests\Organization;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('organization') !== null;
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
            'competition_kind' => ['nullable', 'required_if:category,competition', Rule::in(StoreEventRequest::COMPETITION_KINDS)],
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
            'is_sport_event' => ['boolean'],
            'sport_type' => ['nullable', 'required_if:is_sport_event,true', 'string', Rule::in(StoreEventRequest::SPORT_TYPES)],
            'sport_format' => ['nullable', 'required_if:is_sport_event,true', Rule::in(StoreEventRequest::SPORT_FORMATS)],
            'banner_image' => ['nullable', 'image', 'max:4096'],
        ];
    }
}
