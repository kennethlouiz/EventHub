<?php

namespace App\Models;

use Database\Factories\RegistrationFormSectionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RegistrationFormSection extends Model
{
    /** @use HasFactory<RegistrationFormSectionFactory> */
    use HasFactory;

    protected $fillable = ['event_id', 'title', 'description', 'order'];

    protected $attributes = ['order' => 0];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['order' => 'integer'];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class, 'event_id');
    }

    public function questions(): HasMany
    {
        return $this->hasMany(RegistrationQuestion::class, 'section_id')->orderBy('order');
    }
}
