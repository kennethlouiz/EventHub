<?php

namespace App\Models;

use Database\Factories\EvaluationQuestionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EvaluationQuestion extends Model
{
    /** @use HasFactory<EvaluationQuestionFactory> */
    use HasFactory;

    public const TYPE_RATING = 'rating';

    public const TYPE_TEXT = 'text';

    public const TYPE_MULTIPLE_CHOICE = 'multiple_choice';

    /**
     * @var list<string>
     */
    public const TYPES = [
        self::TYPE_RATING,
        self::TYPE_TEXT,
        self::TYPE_MULTIPLE_CHOICE,
    ];

    /**
     * @var list<string>
     */
    protected $fillable = [
        'evaluation_form_id',
        'section_id',
        'question_text',
        'type',
        'options',
        'is_required',
        'order',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'options' => 'array',
            'is_required' => 'boolean',
            'order' => 'integer',
            'section_id' => 'integer',
        ];
    }

    public function form(): BelongsTo
    {
        return $this->belongsTo(EvaluationForm::class, 'evaluation_form_id');
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(EvaluationFormSection::class, 'section_id');
    }

    public function answers(): HasMany
    {
        return $this->hasMany(EvaluationAnswer::class);
    }
}
