<?php

namespace App\Models;

use App\Concerns\HasLastActor;
use Database\Factories\EventRegistrationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EventRegistration extends Model
{
    /** @use HasFactory<EventRegistrationFactory> */
    use HasFactory, HasLastActor;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'student_id',
        'status',
        'registered_at',
        'fee_paid_at',
        'payment_status',
        'payment_remarks',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'registered_at' => 'datetime',
            'fee_paid_at' => 'datetime',
        ];
    }

    /** Scope for registrations with confirmed fee payment. */
    public function scopeFeePaid($query): void
    {
        $query->whereNotNull('fee_paid_at');
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function answers(): HasMany
    {
        return $this->hasMany(RegistrationAnswer::class);
    }

    /** Scope for active (non-cancelled) registrations. */
    public function scopeActive($query): void
    {
        $query->whereIn('status', ['registered', 'waitlisted']);
    }
}
