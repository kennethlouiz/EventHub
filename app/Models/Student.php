<?php

namespace App\Models;

use App\Concerns\ResolvesUploadedAvatar;
use Database\Factories\StudentFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * Student-guard account and academic profile, also the actor in officer workspaces.
 * Profile completion and suspension are timestamp flags; controllers/middleware
 * enforce their access effects. Serialized role is virtual and credential/2FA
 * material stays hidden; password assignments use the hashed cast.
 */
class Student extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<StudentFactory> */
    use HasFactory, Notifiable, ResolvesUploadedAvatar, TwoFactorAuthenticatable;

    /**
     * The table associated with the model.
     */
    protected $table = 'students';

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
        'student_number',
        'year_level',
        'section',
        'course',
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
        return 'student';
    }

    /**
     * Determine whether the student has completed their profile.
     */
    public function hasCompletedProfile(): bool
    {
        return $this->profile_completed_at !== null;
    }

    /**
     * Determine whether the student account is suspended.
     */
    public function isSuspended(): bool
    {
        return $this->suspended_at !== null;
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(EventRegistration::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function evaluationResponses(): HasMany
    {
        return $this->hasMany(EvaluationResponse::class);
    }

    public function certificates(): HasMany
    {
        return $this->hasMany(Certificate::class);
    }

    public function sportTeams(): BelongsToMany
    {
        return $this->belongsToMany(SportTeam::class, 'sport_team_members');
    }

    public function officerMemberships(): HasMany
    {
        return $this->hasMany(OrganizationOfficer::class);
    }

    public function organizationsAsOfficer(): BelongsToMany
    {
        return $this->belongsToMany(Organization::class, 'organization_officers')
            ->withPivot(['id', 'position', 'duties'])
            ->withTimestamps();
    }
}
