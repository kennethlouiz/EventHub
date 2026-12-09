<?php

namespace App\Models;

use App\Concerns\InvalidatesAdminOverview;
use App\Support\Departments;
use Database\Factories\OrganizationUpdateRequestFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Pending/approved/rejected/cancelled organization identity-change request.
 * Old/new affiliation and naming values are stored together for review history;
 * approval controllers apply accepted changes rather than a model save hook.
 */
class OrganizationUpdateRequest extends Model
{
    /** @use HasFactory<OrganizationUpdateRequestFactory> */
    use HasFactory, InvalidatesAdminOverview;

    public const STATUS_PENDING = 'pending';

    public const STATUS_APPROVED = 'approved';

    public const STATUS_REJECTED = 'rejected';

    public const STATUS_CANCELLED = 'cancelled';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'organization_id',
        'name',
        'acronym',
        'affiliation_type',
        'department',
        'old_name',
        'old_acronym',
        'old_affiliation_type',
        'old_department',
        'status',
        'admin_notes',
        'reviewed_by',
        'reviewed_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'reviewed_by');
    }

    public function scopePending(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_PENDING);
    }

    public function isPending(): bool
    {
        return $this->status === self::STATUS_PENDING;
    }

    public function isApproved(): bool
    {
        return $this->status === self::STATUS_APPROVED;
    }

    public function isRejected(): bool
    {
        return $this->status === self::STATUS_REJECTED;
    }

    public function isCancelled(): bool
    {
        return $this->status === self::STATUS_CANCELLED;
    }

    public function affiliationLabel(): string
    {
        if ($this->affiliation_type === Organization::AFFILIATION_INSTITUTIONAL) {
            return 'Institutional Organization';
        }

        if ($this->department) {
            return Departments::label($this->department);
        }

        return 'College-based';
    }

    public function oldAffiliationLabel(): string
    {
        if ($this->old_affiliation_type === Organization::AFFILIATION_INSTITUTIONAL) {
            return 'Institutional Organization';
        }

        if ($this->old_department) {
            return Departments::label($this->old_department);
        }

        return 'College-based';
    }
}
