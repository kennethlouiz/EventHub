<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CulturalScore extends Model
{
    use HasFactory;

    protected $fillable = [
        'cultural_entry_id',
        'judge_name',
        'criteria_scores',
        'subtotal',
        'deductions',
        'total_score',
        'remarks',
    ];

    protected function casts(): array
    {
        return [
            'criteria_scores' => 'array',
            'subtotal' => 'decimal:2',
            'deductions' => 'decimal:2',
            'total_score' => 'decimal:2',
        ];
    }

    public function entry(): BelongsTo
    {
        return $this->belongsTo(CulturalEntry::class, 'cultural_entry_id');
    }
}
