<?php

namespace App\Models;

use App\Concerns\InvalidatesAdminOverview;
use App\Support\OfficerDuties;
use Database\Factories\OrganizationOfficerFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A student's organization membership and explicit tool duties.
 * Position is a display label rather than an implicit permission role. Workspace
 * resolution checks current membership and duty helpers discard unknown stored grants.
 */
class OrganizationOfficer extends Model
{
    /** @use HasFactory<OrganizationOfficerFactory> */
    use HasFactory, InvalidatesAdminOverview;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'organization_id',
        'student_id',
        'position',
        'duties',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'duties' => 'array',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    /**
     * @return list<string>
     */
    public function assignedDuties(): array
    {
        return OfficerDuties::sanitize($this->duties);
    }

    public function hasDuty(string $duty): bool
    {
        return in_array($duty, $this->assignedDuties(), true);
    }
}
