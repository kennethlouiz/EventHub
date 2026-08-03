<?php

namespace App\Models;

use App\Support\Departments;
use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Event extends Model
{
    /** @use HasFactory<EventFactory> */
    use HasFactory;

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
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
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

    /** Scope for published events visible to students. */
    public function scopePublished($query): void
    {
        $query->where('status', 'published');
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
