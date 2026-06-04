<?php

namespace App\Http\Requests\Organization;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEventRequest extends FormRequest
{
    /**
     * Allowed event categories.
     *
     * @var list<string>
     */
    public const CATEGORIES = ['academic', 'cultural', 'sports', 'seminar', 'workshop', 'competition'];

    /**
     * Statuses an organization may set when managing an event.
     *
     * @var list<string>
     */
    public const STATUSES = ['draft', 'published', 'ongoing', 'completed', 'cancelled'];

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
            'category' => ['required', 'string', Rule::in(self::CATEGORIES)],
            'venue' => ['nullable', 'string', 'max:255'],
            'location_url' => ['nullable', 'url', 'max:2048'],
            'start_datetime' => ['required', 'date'],
            'end_datetime' => ['required', 'date', 'after:start_datetime'],
            'registration_deadline' => ['nullable', 'date', 'before_or_equal:start_datetime'],
            'max_participants' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'status' => ['required', Rule::in(self::STATUSES)],
            'is_featured' => ['boolean'],
            'banner_image' => ['nullable', 'image', 'max:4096'],
        ];
    }
}
