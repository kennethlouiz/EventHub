<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Rules\ImageUpload;
use App\Support\AcademicCatalog;
use App\Support\EventCollaboration;
use App\Support\EventCompetitionSections;
use App\Support\EventSchedule;
use App\Support\EventVerification;
use App\Support\OrganizationContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Normalize event creation input and validate its schedule/competition sections.
 *
 * Shares nested sport/cultural catalogs with competition requests. After-rules
 * apply domain configuration and verification-aware venue checks; publication
 * intent is converted to model states by EventVerification after validation.
 */
class StoreEventRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * Allowed event categories for Events Management (non-competition).
     *
     * @var list<string>
     */
    public const CATEGORIES = ['academic', 'seminar', 'workshop'];

    /**
     * Competition kinds when category is competition.
     *
     * @var list<string>
     */
    public const COMPETITION_KINDS = ['sports', 'cultural', 'sports_and_cultural', 'custom'];

    /**
     * Human-readable labels for competition kinds.
     *
     * @var array<string, string>
     */
    public const COMPETITION_KIND_LABELS = [
        'sports' => 'Sports',
        'cultural' => 'Cultural',
        'sports_and_cultural' => 'Sports & Cultural',
        'custom' => 'Free Form',
    ];

    /**
     * Statuses an organization may set when managing an event.
     *
     * @var list<string>
     */
    public const STATUSES = ['draft', 'published', 'ongoing', 'completed', 'cancelled'];

    /**
     * Allowed sport types for sports/competition events (canonical list for selection).
     *
     * @var list<string>
     */
    public const SPORT_TYPES = [
        'Chess (Open)',
        "Basketball (Men's)",
        "Basketball (Women's)",
        "Volleyball (Men's)",
        "Volleyball (Women's)",
        "Badminton (Men's)",
        "Badminton (Women's)",
        "Table Tennis (Men's)",
        "Table Tennis (Women's)",
        "Lawn Tennis (Men's)",
        "Lawn Tennis (Women's)",
        "Chess (Men's)",
        "Chess (Women's)",
        "Taekwondo (Men's)",
        "Taekwondo (Women's)",
        "Arnis (Men's)",
        "Arnis (Women's)",
        "Athletics (Men's)",
        "Athletics (Women's)",
        "Sepak Takraw (Men's)",
        "Sepak Takraw (Women's)",
        'E-Games (Mobile Legends: Bang Bang)',
        'E-Games (Call of Duty: Mobile)',
        'VALORANT',
        'Honor of Kings',
    ];

    /**
     * Legacy sport types retained for backwards compatibility.
     *
     * @var list<string>
     */
    public const LEGACY_SPORT_TYPES = [
        "Badminton (Men's Singles)",
        "Badminton (Men's Singles A)",
        "Badminton (Men's Singles B)",
        "Badminton (Men's Doubles)",
        "Badminton (Women's Singles)",
        "Badminton (Women's Singles A)",
        "Badminton (Women's Singles B)",
        "Badminton (Women's Doubles)",
        'Badminton (Mixed Doubles)',
        "Table Tennis (Men's Singles)",
        "Table Tennis (Men's Singles A)",
        "Table Tennis (Men's Singles B)",
        "Table Tennis (Men's Doubles)",
        "Table Tennis (Women's Singles)",
        "Table Tennis (Women's Singles A)",
        "Table Tennis (Women's Singles B)",
        "Table Tennis (Women's Doubles)",
        'Table Tennis (Mixed Doubles)',
        "Lawn Tennis (Men's Singles)",
        "Lawn Tennis (Men's Singles A)",
        "Lawn Tennis (Men's Singles B)",
        "Lawn Tennis (Men's Doubles)",
        "Lawn Tennis (Women's Singles)",
        "Lawn Tennis (Women's Singles A)",
        "Lawn Tennis (Women's Singles B)",
        "Lawn Tennis (Women's Doubles)",
        'Mobile Legends: Bang Bang',
        'Call of Duty Mobile',
        'Call of Duty: Mobile',
    ];

    /**
     * Allowed cultural contest types for cultural competitions (canonical list matching official SIKLAB templates).
     *
     * @var list<string>
     */
    public const CULTURAL_TYPES = [
        'Extemporaneous Speaking',
        'Dagliang Talumpati',
        'Story Telling',
        'Pagkwekwento',
        'Essay Writing',
        'Pagsulat ng Sanaysay',
        'Radio Drama',
        'Pop Solo',
        'Vocal Solo (Kundiman)',
        'Vocal Duet',
        'Instrumental Solo (Bandurria)',
        'Instrumental Solo (Piano/Keyboard)',
        'Instrumental Solo (Classical Guitar)',
        'Philippine Folk Dance',
        'Hip Hop Dance',
        'Contemporary Dance',
        'Dance Sports (Latin)',
        'Dance Sports (Standard)',
        'Dance Sports (Third Kind)',
        'Cheer Dance Competition',
        'Charcoal Rendering',
        'Pencil Drawing',
        'Painting',
        'On-the-Spot Poster Making',
        'Photography',
        'Academic Contest / Quiz Bowl',
        'Mr. and Ms. Intramurals',
    ];

    /**
     * Legacy cultural types retained for backwards compatibility.
     *
     * @var list<string>
     */
    public const LEGACY_CULTURAL_TYPES = [
        'Extemporaneous Speech / Dagliang Talumpati',
        'Story Telling / Pagkukwento',
        'Essay Writing / Pagsulat ng Sanaysay',
        'Instrumental Solo',
        'Dance Sports',
        'Dance',
        'Vocal Solo',
        'Band',
        'Cheerdance',
        'Spoken Word',
        'Theatrical Play',
    ];

    /**
     * Get all allowed sport types including legacy aliases for validation.
     *
     * @return list<string>
     */
    public static function allSportTypes(): array
    {
        return array_values(array_unique([...self::SPORT_TYPES, ...self::LEGACY_SPORT_TYPES]));
    }

    /**
     * Get all allowed cultural contest types including legacy aliases for validation.
     *
     * @return list<string>
     */
    public static function allCulturalTypes(): array
    {
        return array_values(array_unique([...self::CULTURAL_TYPES, ...self::LEGACY_CULTURAL_TYPES]));
    }

    /**
     * Allowed sport event formats.
     *
     * @var list<string>
     */
    public const SPORT_FORMATS = ['individual', 'team'];

    /**
     * Allowed bracket formats for sports events.
     *
     * @var list<string>
     */
    public const BRACKET_FORMATS = ['none', 'single_elimination', 'double_elimination', 'round_robin'];

    /**
     * Human-readable labels for bracket formats.
     *
     * @var array<string, string>
     */
    public const BRACKET_FORMAT_LABELS = [
        'none' => 'None',
        'single_elimination' => 'Single Elimination',
        'double_elimination' => 'Double Elimination',
        'round_robin' => 'Round Robin',
    ];

    /**
     * @var list<string>
     */
    public const PLAYOFF_FORMATS = ['none', 'single_elimination', 'double_elimination'];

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
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category' => ['required', 'string', Rule::in(self::CATEGORIES)],
            'competition_kind' => ['prohibited'],
            'venue' => ['nullable', 'string', 'max:255'],
            'location_url' => ['nullable', 'url', 'max:2048'],
            'start_datetime' => ['required', 'date', 'after_or_equal:'.now()->subMinutes(5)->toDateTimeString()],
            'end_datetime' => ['required', 'date', 'after:start_datetime'],
            'registration_deadline' => [
                'nullable',
                'date',
                'after_or_equal:'.now()->subMinutes(5)->toDateTimeString(),
                'before_or_equal:start_datetime',
            ],
            'accepts_registrations' => ['nullable', 'boolean'],
            'max_participants' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'status' => ['sometimes', 'string'],
            'is_published' => ['sometimes', 'boolean'],
            ...EventVerification::rules(),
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
                Rule::notIn([app(OrganizationContext::class)->organization()->id]),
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

    /**
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                EventVerification::guardVenue($validator, $this);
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
