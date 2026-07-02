<?php

namespace App\Models;

use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Event extends Model
{
    /** @use HasFactory<EventFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'organization_id',
        'title',
        'description',
        'banner_image',
        'category',
        'competition_kind',
        'venue',
        'location_url',
        'start_datetime',
        'end_datetime',
        'registration_deadline',
        'max_participants',
        'status',
        'is_featured',
        'attendance_required',
        'fee',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'start_datetime' => 'datetime',
            'end_datetime' => 'datetime',
            'registration_deadline' => 'datetime',
            'is_featured' => 'boolean',
            'attendance_required' => 'boolean',
            'fee' => 'decimal:2',
            'max_participants' => 'integer',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(EventRegistration::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function evaluationForm(): HasOne
    {
        return $this->hasOne(EvaluationForm::class);
    }

    public function certificates(): HasMany
    {
        return $this->hasMany(Certificate::class);
    }

    public function sportEvent(): HasOne
    {
        return $this->hasOne(SportEvent::class);
    }

    /** Scope for published events visible to students. */
    public function scopePublished($query): void
    {
        $query->where('status', 'published');
    }
}
