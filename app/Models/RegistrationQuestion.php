<?php

namespace App\Models;

use Database\Factories\RegistrationQuestionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Event registration question with ordered section placement and selectable options.
 * Checkbox answers allow multiple selections. Free-text Other is supported only
 * for multiple-choice/checkbox types and additionally requires allows_other.
 */
class RegistrationQuestion extends Model
{
    /** @use HasFactory<RegistrationQuestionFactory> */
    use HasFactory;

    public const TYPE_TEXT = 'text';

    public const TYPE_MULTIPLE_CHOICE = 'multiple_choice';

    public const TYPE_DROPDOWN = 'dropdown';

    public const TYPE_CHECKBOX = 'checkbox';

    /**
     * @var list<string>
     */
    public const TYPES = [
        self::TYPE_TEXT,
        self::TYPE_MULTIPLE_CHOICE,
        self::TYPE_DROPDOWN,
        self::TYPE_CHECKBOX,
    ];

    /**
     * Determine whether the question requires selectable options.
     */
    public function hasOptions(): bool
    {
        return in_array($this->type, [
            self::TYPE_MULTIPLE_CHOICE,
            self::TYPE_DROPDOWN,
            self::TYPE_CHECKBOX,
        ], true);
    }

    /**
     * Determine whether the question allows selecting multiple answers.
     */
    public function allowsMultipleSelections(): bool
    {
        return $this->type === self::TYPE_CHECKBOX;
    }

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'section_id',
        'question_text',
        'type',
        'options',
        'is_required',
        'allows_other',
        'order',
    ];

    /**
     * @var array<string, mixed>
     */
    protected $attributes = ['allows_other' => false];

    public function supportsOther(): bool
    {
        return in_array($this->type, [self::TYPE_MULTIPLE_CHOICE, self::TYPE_CHECKBOX], true);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'options' => 'array',
            'is_required' => 'boolean',
            'allows_other' => 'boolean',
            'order' => 'integer',
            'section_id' => 'integer',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(RegistrationFormSection::class, 'section_id');
    }

    public function answers(): HasMany
    {
        return $this->hasMany(RegistrationAnswer::class);
    }
}
