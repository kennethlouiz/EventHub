<?php

namespace App\Models;

use App\Support\OfficerDuties;
use Database\Factories\OrganizationOfficerFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrganizationOfficer extends Model
{
    /** @use HasFactory<OrganizationOfficerFactory> */
    use HasFactory;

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
