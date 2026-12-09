<?php

namespace App\Models;

use App\Concerns\InvalidatesAdminOverview;
use App\Concerns\ResolvesUploadedAvatar;
use App\Support\AcademicCatalog;
use App\Support\Departments;
use Database\Factories\OrganizationFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * Organization-guard account owning events and hosting student officer workspaces.
 * College/institutional affiliation is separate from approval status and suspension.
 * Credential fields are hidden from serialization; assigning passwords hashes them.
 */
class Organization extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<OrganizationFactory> */
    use HasFactory, InvalidatesAdminOverview, Notifiable, ResolvesUploadedAvatar, TwoFactorAuthenticatable;

    /**
     * The table associated with the model.
     */
    protected $table = 'organizations';

    public const AFFILIATION_COLLEGE = 'college';

    public const AFFILIATION_INSTITUTIONAL = 'institutional';

    /**
     * @var list<string>
     */
    public const AFFILIATION_TYPES = [
        self::AFFILIATION_COLLEGE,
        self::AFFILIATION_INSTITUTIONAL,
    ];

    /**
     * @var array<string, string>
     */
    protected $attributes = [
        'affiliation_type' => self::AFFILIATION_COLLEGE,
    ];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'google_id',
        'avatar',
        'avatar_type',
        'department',
        'affiliation_type',
        'acronym',
        'description',
        'office_location',
        'logo',
        'status',
        'email_verified_at',
        'profile_completed_at',
        'suspended_at',
        'receipt_template',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'remember_token',
    ];

    protected $appends = ['role'];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'profile_completed_at' => 'datetime',
            'suspended_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'receipt_template' => 'array',
        ];
    }

    /**
     * Get the role attribute (virtual).
     */
    public function getRoleAttribute(): string
    {
        return 'organization';
    }

    /**
     * Determine whether the organization has completed its profile.
     */
    public function hasCompletedProfile(): bool
    {
        return $this->profile_completed_at !== null;
    }

    public function isInstitutional(): bool
    {
        return $this->affiliation_type === self::AFFILIATION_INSTITUTIONAL;
    }

    /**
     * Students that belong to this organization's department, or null when the
     * organization has no department (institutional or unassigned).
     * Only completed profiles are included. Catalog aliases preserve matching for
     * historical department labels; a null result must not become an unrestricted
     * all-students query in callers.
     *
     * @return Builder<Student>|null
     */
    public function departmentStudentsQuery(): ?Builder
    {
        $department = $this->department;

        if ($this->isInstitutional() || $department === null || trim($department) === '') {
            return null;
        }

        $departmentCode = Departments::resolveCode($department);

        return Student::query()
            ->whereNotNull('profile_completed_at')
            ->whereIn('department', $departmentCode === null ? [$department] : app(AcademicCatalog::class)->collegeValues($departmentCode));
    }

    public function affiliationLabel(): string
    {
        if ($this->isInstitutional()) {
            return 'Institutional Organization';
        }

        if ($this->department) {
            return Departments::label($this->department);
        }

        return 'College-based';
    }

    /**
     * Determine whether the organization account is suspended.
     */
    public function isSuspended(): bool
    {
        return $this->suspended_at !== null;
    }

    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }

    public function collaboratedEvents(): BelongsToMany
    {
        return $this->belongsToMany(Event::class, 'event_collaborators')
            ->withTimestamps();
    }

    public function officerMemberships(): HasMany
    {
        return $this->hasMany(OrganizationOfficer::class);
    }

    public function officers(): BelongsToMany
    {
        return $this->belongsToMany(Student::class, 'organization_officers')
            ->withPivot(['id', 'position', 'duties'])
            ->withTimestamps();
    }

    public function updateRequests(): HasMany
    {
        return $this->hasMany(OrganizationUpdateRequest::class);
    }

    public function pendingUpdateRequest(): HasOne
    {
        return $this->hasOne(OrganizationUpdateRequest::class)
            ->where('status', OrganizationUpdateRequest::STATUS_PENDING)
            ->latestOfMany();
    }

    public function latestUpdateRequest(): HasOne
    {
        return $this->hasOne(OrganizationUpdateRequest::class)->latestOfMany();
    }
}
