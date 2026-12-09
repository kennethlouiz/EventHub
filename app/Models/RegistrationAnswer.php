<?php

namespace App\Models;

use Database\Factories\RegistrationAnswerFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Store structured option selections and separate Other text alongside legacy answer_text. */
class RegistrationAnswer extends Model
{
    /** @use HasFactory<RegistrationAnswerFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_registration_id',
        'registration_question_id',
        'answer_text',
        'selected_options',
        'other_text',
    ];

    protected function casts(): array
    {
        return ['selected_options' => 'array'];
    }

    /**
     * Prefer structured selections; otherwise interpret the legacy answer string.
     * Legacy checkbox values are comma-delimited, so labels containing commas cannot
     * be reconstructed unambiguously. Other text is not mixed into this selection list.
     *
     * @return list<string>
     */
    public function selectedOptions(RegistrationQuestion $question): array
    {
        if ($this->selected_options !== null) {
            return $this->selected_options;
        }

        if ($question->type === RegistrationQuestion::TYPE_CHECKBOX) {
            return array_values(array_filter(array_map(trim(...), explode(',', $this->answer_text)), fn (string $value): bool => $value !== ''));
        }

        return $question->hasOptions() && trim($this->answer_text) !== '' ? [trim($this->answer_text)] : [];
    }

    public function registration(): BelongsTo
    {
        return $this->belongsTo(EventRegistration::class, 'event_registration_id');
    }

    public function question(): BelongsTo
    {
        return $this->belongsTo(RegistrationQuestion::class, 'registration_question_id');
    }
}
