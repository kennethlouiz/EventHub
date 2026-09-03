<?php

namespace App\Models;

use Database\Factories\OrganizationFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Fortify\TwoFactorAuthenticatable;

class Organization extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<OrganizationFactory> */
    use HasFactory, Notifiable, TwoFactorAuthenticatable;

    /**
     * The table associated with the model.
     */
    protected $table = 'organizations';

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
        'acronym',
        'description',
        'logo',
        'status',
        'email_verified_at',
        'profile_completed_at',
        'suspended_at',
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
}
