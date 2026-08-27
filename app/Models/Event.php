<?php

namespace App\Models;

use App\Concerns\HasLastActor;
use App\Support\Departments;
use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Event extends Model
{
    /** @use HasFactory<EventFactory> */
    use HasFactory, HasLastActor;

    public const CONCLUDED_MUTATION_MESSAGE = 'This event has concluded. You can postpone, move, or extend the schedule.';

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
        'allowed_departments',
        'certificate_template',
        'certificate_name_offset_y',
        'certificate_name_font_size',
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
            'allowed_departments' => 'array',
            'certificate_name_offset_y' => 'integer',
            'certificate_name_font_size' => 'integer',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function collaborators(): BelongsToMany
    {
        return $this->belongsToMany(Organization::class, 'event_collaborators')
            ->withTimestamps();
    }

    public function scopeAccessibleTo(Builder $query, Organization $organization): Builder
    {
        return $query->where(function (Builder $query) use ($organization): void {
            $query->where('organization_id', $organization->id)
                ->orWhereHas(
                    'collaborators',
                    fn (Builder $query) => $query->whereKey($organization->id),
                );
        });
    }

    public function isManagedBy(Organization $organization): bool
    {
        return $this->organization_id === $organization->id
            || $this->collaborators()->whereKey($organization->id)->exists();
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(EventRegistration::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function attendanceSessions(): HasMany
    {
        return $this->hasMany(AttendanceSession::class)->orderBy('sort_order')->orderBy('id');
    }

    public function openAttendanceSession(): HasOne
    {
        return $this->hasOne(AttendanceSession::class)->where('status', AttendanceSession::STATUS_OPEN);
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

    public function sportEvents(): HasMany
    {
        return $this->hasMany(SportEvent::class)->orderBy('sport_type');
    }

    public function culturalEvent(): HasOne
    {
        return $this->hasOne(CulturalEvent::class);
    }

    public function culturalEvents(): HasMany
    {
        return $this->hasMany(CulturalEvent::class)->orderBy('cultural_type');
    }

    public function registrationQuestions(): HasMany
    {
        return $this->hasMany(RegistrationQuestion::class)->orderBy('order');
    }

    public function announcements(): HasMany
    {
        return $this->hasMany(Announcement::class)->orderByDesc('created_at')->orderByDesc('id');
    }

    /** Scope for published events visible to students. */
    public function scopePublished($query): void
    {
        $query->where('status', 'published');
    }

    /**
     * Whether the event has reached or passed its end time.
     */
    public function hasConcluded(): bool
    {
        if (in_array($this->status, ['draft', 'cancelled'], true)) {
            return false;
        }

        if ($this->status === 'completed') {
            return true;
        }

        return $this->end_datetime !== null && $this->end_datetime->isPast();
    }

    /**
     * Set status from the current schedule after a postpone, move, or extension.
     */
    public function applyScheduleLifecycleStatus(): void
    {
        if (in_array($this->status, ['draft', 'cancelled'], true)) {
            return;
        }

        if ($this->end_datetime !== null && $this->end_datetime->isPast()) {
            $this->status = 'completed';

            return;
        }

        if ($this->start_datetime !== null && $this->start_datetime->lte(now())) {
            $this->status = 'ongoing';

            return;
        }

        $this->status = 'published';
    }

    public function abortIfConcluded(): void
    {
        abort_if($this->hasConcluded(), 403, self::CONCLUDED_MUTATION_MESSAGE);
    }

    /**
     * Organizations can draft and enable evaluation while the event is published, ongoing, or completed.
     */
    public function canManageEvaluationForm(): bool
    {
        return in_array($this->status, ['published', 'ongoing', 'completed'], true);
    }

    /**
     * Postpone, move, or extend a concluded event and reopen it when the new end is in the future.
     *
     * @param  array{start_datetime: mixed, end_datetime: mixed, venue?: mixed, location_url?: mixed}  $attributes
     */
    public function reschedule(array $attributes): void
    {
        $this->fill([
            'start_datetime' => $attributes['start_datetime'],
            'end_datetime' => $attributes['end_datetime'],
            'venue' => array_key_exists('venue', $attributes) ? $attributes['venue'] : $this->venue,
            'location_url' => array_key_exists('location_url', $attributes) ? $attributes['location_url'] : $this->location_url,
        ]);
        $this->applyScheduleLifecycleStatus();
        $this->save();
    }

    /**
     * Advance published/ongoing events whose end time has passed to completed,
     * and published events that have started to ongoing.
     */
    public static function syncLifecycleStatuses(): void
    {
        static::query()
            ->whereIn('status', ['published', 'ongoing'])
            ->whereNotNull('end_datetime')
            ->where('end_datetime', '<', now())
            ->update(['status' => 'completed']);

        static::query()
            ->where('status', 'published')
            ->where('start_datetime', '<=', now())
            ->where(function ($query): void {
                $query->whereNull('end_datetime')
                    ->orWhere('end_datetime', '>=', now());
            })
            ->update(['status' => 'ongoing']);
    }

    public function isOpenToAllDepartments(): bool
    {
        $allowed = $this->allowed_departments;

        return $allowed === null || $allowed === [];
    }

    public function allowsDepartment(?string $departmentCode): bool
    {
        if ($this->isOpenToAllDepartments()) {
            return true;
        }

        if ($departmentCode === null) {
            return false;
        }

        return in_array($departmentCode, $this->allowed_departments ?? [], true);
    }

    public function allowsStudent(Student $student): bool
    {
        return $this->allowsDepartment(Departments::resolveCode($student->department));
    }

    public function registrationBlockedReasonFor(?Student $student): ?string
    {
        if ($student === null || $this->allowsStudent($student)) {
            return null;
        }

        return Departments::restrictionMessage($this->allowed_departments ?? []);
    }

    public function applyStudentRegistrationContext(Student $student): void
    {
        $this->can_register = $this->allowsStudent($student);
        $this->registration_blocked_reason = $this->registrationBlockedReasonFor($student);
    }
}
