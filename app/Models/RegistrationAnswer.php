<?php

namespace App\Models;

use Database\Factories\RegistrationAnswerFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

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
    ];

    public function registration(): BelongsTo
    {
        return $this->belongsTo(EventRegistration::class, 'event_registration_id');
    }

    public function question(): BelongsTo
    {
        return $this->belongsTo(RegistrationQuestion::class, 'registration_question_id');
    }
}
