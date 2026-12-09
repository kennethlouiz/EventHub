<?php

namespace App\Models;

use App\Concerns\HasLastActor;
use Database\Factories\EvaluationFormFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Event evaluation definition with ordered sections/questions and eligibility options.
 * is_active controls availability; allows_evaluation_without_attendance is an
 * explicit exception consumed by eligibility checks, not an automatic attendance record.
 */
class EvaluationForm extends Model
{
    /** @use HasFactory<EvaluationFormFactory> */
    use HasFactory, HasLastActor;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'title',
        'description',
        'is_active',
        'allows_evaluation_without_attendance',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'allows_evaluation_without_attendance' => 'boolean',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function sections(): HasMany
    {
        return $this->hasMany(EvaluationFormSection::class)->orderBy('order');
    }

    public function questions(): HasMany
    {
        return $this->hasMany(EvaluationQuestion::class)->orderBy('order');
    }

    public function responses(): HasMany
    {
        return $this->hasMany(EvaluationResponse::class);
    }
}
