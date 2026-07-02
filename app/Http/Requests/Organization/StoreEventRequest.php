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
    public const CATEGORIES = ['academic', 'seminar', 'workshop', 'competition'];

    /**
     * Competition kinds when category is competition.
     *
     * @var list<string>
     */
    public const COMPETITION_KINDS = ['sports', 'cultural', 'sports_and_cultural'];

    /**
     * Human-readable labels for competition kinds.
     *
     * @var array<string, string>
     */
    public const COMPETITION_KIND_LABELS = [
        'sports' => 'Competition – Sports',
        'cultural' => 'Competition – Cultural',
        'sports_and_cultural' => 'Competition – Sports and Cultural',
    ];

    /**
     * Statuses an organization may set when managing an event.
     *
     * @var list<string>
     */
    public const STATUSES = ['draft', 'published', 'ongoing', 'completed', 'cancelled'];

    /**
     * Allowed sport types for sports/competition events.
     *
     * @var list<string>
     */
    public const SPORT_TYPES = [
        'Basketball',
        'Volleyball',
        'Badminton',
        'Table Tennis',
        'Chess',
        'Sepak Takraw',
    ];

    /**
     * Allowed sport event formats.
     *
     * @var list<string>
     */
    public const SPORT_FORMATS = ['individual', 'team'];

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
            'competition_kind' => ['nullable', 'required_if:category,competition', Rule::in(self::COMPETITION_KINDS)],
            'venue' => ['nullable', 'string', 'max:255'],
            'location_url' => ['nullable', 'url', 'max:2048'],
            'start_datetime' => ['required', 'date'],
            'end_datetime' => ['required', 'date', 'after:start_datetime'],
            'registration_deadline' => ['nullable', 'date', 'before_or_equal:start_datetime'],
            'max_participants' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'status' => ['required', Rule::in(self::STATUSES)],
            'is_featured' => ['boolean'],
            'attendance_required' => ['boolean'],
            'fee' => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            'is_sport_event' => ['boolean'],
            'sport_type' => ['nullable', 'required_if:is_sport_event,true', 'string', Rule::in(self::SPORT_TYPES)],
            'sport_format' => ['nullable', 'required_if:is_sport_event,true', Rule::in(self::SPORT_FORMATS)],
            'banner_image' => ['nullable', 'image', 'max:4096'],
        ];
    }
}
