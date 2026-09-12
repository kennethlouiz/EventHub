<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CompetitionProtest extends Model
{
    use HasFactory;

    public const FEE_REQUIRED = 5000.00;

    public const MAX_HOURS_TO_FILE = 6;

    public const STATUS_PENDING = 'pending';

    public const STATUS_UNDER_REVIEW = 'under_review';

    public const STATUS_UPHELD = 'upheld';

    public const STATUS_DISMISSED = 'dismissed';

    public const STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_UNDER_REVIEW,
        self::STATUS_UPHELD,
        self::STATUS_DISMISSED,
    ];

    protected $fillable = [
        'event_id',
        'sport_event_id',
        'cultural_event_id',
        'sport_match_id',
        'organization_id',
        'student_id',
        'match_concluded_at',
        'filed_at',
        'fee_amount',
        'fee_paid',
        'game_name',
        'contested_decision',
        'reason',
        'status',
        'adjudication_notes',
        'adjudicated_by',
        'adjudicated_at',
    ];

    protected function casts(): array
    {
        return [
            'match_concluded_at' => 'datetime',
            'filed_at' => 'datetime',
            'fee_amount' => 'decimal:2',
            'fee_paid' => 'boolean',
            'adjudicated_at' => 'datetime',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function sportEvent(): BelongsTo
    {
        return $this->belongsTo(SportEvent::class);
    }

    public function culturalEvent(): BelongsTo
    {
        return $this->belongsTo(CulturalEvent::class);
    }

    public function sportMatch(): BelongsTo
    {
        return $this->belongsTo(SportMatch::class);
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function isWithinDeadline(): bool
    {
        if (! $this->match_concluded_at) {
            return true;
        }

        return $this->filed_at->diffInHours($this->match_concluded_at, false) <= self::MAX_HOURS_TO_FILE;
    }
}
