<?php

namespace App\Models;

use App\Concerns\HasLastActor;
use App\Concerns\InvalidatesAdminOverview;
use Database\Factories\EventRegistrationFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Student/event enrollment and independently tracked payment/receipt state.
 * Registered and waitlisted records count as active for shared queries; cancellation
 * does not erase historical answers or receipt snapshots through this model alone.
 */
class EventRegistration extends Model
{
    /** @use HasFactory<EventRegistrationFactory> */
    use HasFactory, HasLastActor, InvalidatesAdminOverview;

    /** Only reassignment changes the unfiltered event registration totals shown to admins. */
    protected function adminOverviewAttributes(): array
    {
        return ['event_id'];
    }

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
        'receipt_snapshot',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'registered_at' => 'datetime',
            'fee_paid_at' => 'datetime',
            'receipt_snapshot' => 'array',
        ];
    }

    /** Scope for registrations with confirmed fee payment. */
    public function scopeFeePaid($query): void
    {
        $query->whereNotNull('fee_paid_at');
    }

    /**
     * Select active paid, nonwaived entries with a receipt snapshot or positive event fee.
     * A snapshot preserves receipt availability when the event's current fee later changes.
     */
    public function scopeReceiptable(Builder $query): void
    {
        $query->active()->feePaid()
            ->where(fn (Builder $payment) => $payment->whereNull('payment_status')->orWhere('payment_status', '!=', 'waived'))
            ->where(fn (Builder $fee) => $fee->whereNotNull('receipt_snapshot')->orWhereHas('event', fn (Builder $event) => $event->where('fee', '>', 0)));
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
