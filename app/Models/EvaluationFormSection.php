<?php

namespace App\Models;

use Database\Factories\EvaluationFormSectionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EvaluationFormSection extends Model
{
    /** @use HasFactory<EvaluationFormSectionFactory> */
    use HasFactory;

    protected $fillable = ['evaluation_form_id', 'title', 'description', 'order'];

    protected $attributes = ['order' => 0];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['order' => 'integer'];
    }

    public function form(): BelongsTo
    {
        return $this->belongsTo(EvaluationForm::class, 'evaluation_form_id');
    }

    public function questions(): HasMany
    {
        return $this->hasMany(EvaluationQuestion::class, 'section_id')->orderBy('order');
    }
}
