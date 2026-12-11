<?php

namespace App\Models;

use App\Concerns\HasLastActor;
use App\Concerns\InvalidatesAdminOverview;
use App\Events\AdminOverviewUpdated;
use App\Notifications\EvaluationOpenedNotification;
use App\Notifications\EventCancelledNotification;
use App\Notifications\EventRescheduledNotification;
use App\Notifications\EventStartedNotification;
use App\Support\CourseCatalog;
use App\Support\CspcIntramuralsRules;
use App\Support\DeclaredTeamRosterService;
use App\Support\Departments;
use App\Support\EventVerification;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Notification as NotificationFacade;
use Illuminate\Support\Str;

class Event extends Model
{
    /** @use HasFactory<EventFactory> */
    use HasFactory, HasLastActor, InvalidatesAdminOverview;

    public const CONCLUDED_MUTATION_MESSAGE = 'This event has concluded. You can postpone, move, or extend the schedule.';

    public const RULESET_CSPC_INTRAMURALS_2025 = 'cspc_intramurals_2025';

    public const COMPETITION_RULESETS = [
        self::RULESET_CSPC_INTRAMURALS_2025,
    ];

    public const SCORING_MODE_PLACEMENT = 'placement';

    public const SCORING_MODE_MEDALS = 'medals';

    public const OVERALL_SCORING_MODES = [
        self::SCORING_MODE_PLACEMENT,
        self::SCORING_MODE_MEDALS,
    ];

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
        'competition_ruleset',
        'overall_scoring_mode',
        'venue',
        'location_url',
        'schedule_mode',
        'schedule_days',
        'start_datetime',
        'end_datetime',
        'games_start_date',
        'registration_deadline',
        'accepts_registrations',
        'max_participants',
        'status',
        'verification_status',
        'proposal_path',
        'is_featured',
        'attendance_required',
        'archived_at',
        'fee',
        'fee_exempted_departments',
        'fee_exempted_programs',
        'allowed_departments',
        'allowed_programs',
        'certificate_template',
        'certificate_name_offset_y',
        'certificate_name_offset_x',
        'certificate_name_font_size',
        'certificate_size',
        'certificate_name_font_family',
        'certificate_body_font_family',
        'receipt_template_mode',
        'receipt_template',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'receipt_template' => 'array',
            'start_datetime' => 'datetime',
            'end_datetime' => 'datetime',
            'games_start_date' => 'date',
            'registration_deadline' => 'datetime',
            'accepts_registrations' => 'boolean',
            'archived_at' => 'datetime',
            'is_featured' => 'boolean',
            'attendance_required' => 'boolean',
            'fee' => 'decimal:2',
            'fee_exempted_departments' => 'array',
            'fee_exempted_programs' => 'array',
            'max_participants' => 'integer',
            'allowed_departments' => 'array',
            'allowed_programs' => 'array',
            'certificate_name_offset_y' => 'integer',
            'certificate_name_offset_x' => 'integer',
            'certificate_name_font_size' => 'integer',
        ];
    }

    protected $attributes = ['schedule_mode' => 'continuous', 'receipt_template_mode' => 'default'];

    protected $with = ['scheduleDays'];

    /** @var list<array{date:string,start_time:string,end_time:string}>|null */
    protected ?array $pendingScheduleDays = null;

    public function scheduleDays(): HasMany
    {
        return $this->hasMany(EventScheduleDay::class)->orderBy('date');
    }

    /**
     * @return HasMany<EventVerificationReview, $this>
     */
    public function verificationReviews(): HasMany
    {
        return $this->hasMany(EventVerificationReview::class);
    }

    /**
     * @return HasOne<EventVerificationReview, $this>
     */
    public function latestVerificationReview(): HasOne
    {
        return $this->hasOne(EventVerificationReview::class)->latestOfMany();
    }

    /** @param list<array{date:string,start_time:string,end_time:string}> $days */
    public function setScheduleDaysAttribute(array $days): void
    {
        $this->pendingScheduleDays = $days;
    }

    /** @return list<array{date:string,start_time:string,end_time:string}> */
    public function scheduleDaysPayload(): array
    {
        if ($this->pendingScheduleDays !== null) {
            return collect($this->pendingScheduleDays)->sortBy('date')->values()->all();
        }

        return $this->scheduleDays->map(fn (EventScheduleDay $day): array => [
            'date' => $day->date->format('Y-m-d'),
            'start_time' => substr($day->start_time, 0, 5),
            'end_time' => substr($day->end_time, 0, 5),
        ])->all();
    }

    public function save(array $options = []): bool
    {
        if ($this->pendingScheduleDays === null) {
            return parent::save($options);
        }

        return $this->getConnection()->transaction(function () use ($options): bool {
            $overviewAttributesChanged = ! $this->exists || $this->isDirty($this->adminOverviewAttributes());
            $previousDays = $this->scheduleDays()->get()->map(fn (EventScheduleDay $day): array => [
                'date' => $day->date->format('Y-m-d'),
                'start_time' => substr($day->start_time, 0, 5),
                'end_time' => substr($day->end_time, 0, 5),
            ])->all();
            $saved = parent::save($options);
            if ($saved) {
                $this->scheduleDays()->delete();
                if ($this->schedule_mode === 'specific_days') {
                    $this->scheduleDays()->createMany($this->pendingScheduleDays);
                }
                $this->pendingScheduleDays = null;
                $this->load('scheduleDays');
                if (! $overviewAttributesChanged && $previousDays !== $this->scheduleDaysPayload()) {
                    AdminOverviewUpdated::dispatch();
                }
            }

            return $saved;
        });
    }

    public function occursOn(CarbonInterface|string $date): bool
    {
        $date = CarbonImmutable::parse($date, config('app.timezone'))->format('Y-m-d');
        if ($this->schedule_mode === 'specific_days') {
            return collect($this->scheduleDaysPayload())->contains('date', $date);
        }

        return $this->start_datetime !== null && $this->end_datetime !== null
            && $date >= $this->start_datetime->format('Y-m-d') && $date <= $this->end_datetime->format('Y-m-d');
    }

    public function effectiveGamesStartDate(): ?CarbonImmutable
    {
        $date = $this->games_start_date ?? $this->start_datetime;

        return $date === null ? null : CarbonImmutable::instance($date)->timezone(config('app.timezone'))->startOfDay();
    }

    public function containsScheduleWindow(CarbonInterface|string $start, CarbonInterface|string $end): bool
    {
        $start = CarbonImmutable::parse($start, config('app.timezone'));
        $end = CarbonImmutable::parse($end, config('app.timezone'));
        if ($this->schedule_mode !== 'specific_days') {
            return $start >= $this->start_datetime && $end <= $this->end_datetime;
        }
        foreach ($this->scheduleDaysPayload() as $day) {
            $from = CarbonImmutable::parse($day['date'].' '.$day['start_time'], config('app.timezone'));
            $until = CarbonImmutable::parse($day['date'].' '.$day['end_time'], config('app.timezone'));
            if ($start >= $from && $end <= $until) {
                return true;
            }
        }

        return false;
    }

    public function nextScheduleStart(): ?CarbonImmutable
    {
        foreach ($this->scheduleDaysPayload() as $day) {
            $start = CarbonImmutable::parse($day['date'].' '.$day['start_time'], config('app.timezone'));
            if ($start->isFuture()) {
                return $start;
            }
        }

        return null;
    }

    public function scheduleDescription(): string
    {
        if ($this->schedule_mode !== 'specific_days') {
            return $this->start_datetime?->format('M j, Y g:i A').' to '.$this->end_datetime?->format('M j, Y g:i A');
        }

        return collect($this->scheduleDaysPayload())->map(fn (array $day): string => CarbonImmutable::parse($day['date'].' '.$day['start_time'], config('app.timezone'))->format('M j, Y g:i A')
            .' to '.CarbonImmutable::parse($day['date'].' '.$day['end_time'], config('app.timezone'))->format('g:i A')
        )->implode('; ');
    }

    protected static function booted(): void
    {
        static::creating(function (Event $event): void {
            if ($event->share_slug !== null) {
                return;
            }

            $base = trim(Str::substr(Str::slug($event->title), 0, 150), '-');
            if ($base === '' || ctype_digit($base[0])) {
                $base = 'event'.($base === '' ? '' : '-'.$base);
            }

            $slug = $base;
            $suffix = 2;
            while (static::query()->where('share_slug', $slug)->exists()) {
                $slug = $base.'-'.$suffix++;
            }

            $event->share_slug = $slug;
        });
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function collaborators(): BelongsToMany
    {
        return $this->belongsToMany(Organization::class, 'event_collaborators')
            ->withPivot('duties')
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

    public function scopeAccessibleForDuty(Builder $query, Organization $organization, string $duty): Builder
    {
        return $query->where(function (Builder $query) use ($organization, $duty): void {
            $query->where('organization_id', $organization->id)
                ->orWhereHas('collaborators', fn (Builder $collaborators): Builder => $collaborators
                    ->whereKey($organization->id)->whereJsonContains('event_collaborators.duties', $duty));
        });
    }

    public function scopeArchived(Builder $query): Builder
    {
        return $query->whereNotNull('archived_at');
    }

    public function scopeNotArchived(Builder $query): Builder
    {
        return $query->whereNull('archived_at');
    }

    public function isArchived(): bool
    {
        return $this->archived_at !== null;
    }

    public function archive(): bool
    {
        return $this->forceFill(['archived_at' => now()])->save();
    }

    public function unarchive(): bool
    {
        return $this->forceFill(['archived_at' => null])->save();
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
        return $this->hasMany(AttendanceSession::class)->chaperone('event')->orderBy('session_date')->orderBy('sort_order')->orderBy('id');
    }

    public function openAttendanceSession(): HasOne
    {
        return $this->hasOne(AttendanceSession::class)->chaperone('event')->where('status', AttendanceSession::STATUS_OPEN);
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

    public function registrationSections(): HasMany
    {
        return $this->hasMany(RegistrationFormSection::class)->orderBy('order');
    }

    public function registrationQuestions(): HasMany
    {
        return $this->hasMany(RegistrationQuestion::class)->orderBy('order');
    }

    public function announcements(): HasMany
    {
        return $this->hasMany(Announcement::class)->orderByDesc('created_at')->orderByDesc('id');
    }

    public function competitionTeams(): HasMany
    {
        return $this->hasMany(CompetitionTeam::class)->orderBy('name');
    }

    /**
     * Synchronize declared teams for this competition.
     *
     * @param  list<string|array{name: string, code?: ?string, color?: ?string, department?: ?string}>  $teams
     */
    public function syncDeclaredTeams(array $teams): void
    {
        $keptNames = [];

        foreach ($teams as $teamData) {
            $name = is_array($teamData) ? trim($teamData['name'] ?? '') : trim((string) $teamData);
            if ($name === '') {
                continue;
            }

            $attributes = [
                'code' => is_array($teamData) ? ($teamData['code'] ?? null) : null,
                'color' => is_array($teamData) ? ($teamData['color'] ?? null) : null,
                'department' => is_array($teamData) ? ($teamData['department'] ?? null) : null,
            ];

            $team = $this->competitionTeams()->firstOrNew(['name' => $name]);
            $team->fill(array_filter($attributes, fn ($v) => $v !== null));
            $team->save();

            $keptNames[] = $name;
        }

        if (! empty($keptNames)) {
            $this->competitionTeams()
                ->whereNotIn('name', $keptNames)
                ->whereDoesntHave('sportTeams.memberships')
                ->whereDoesntHave('culturalEntries')
                ->delete();
        }

        if ($this->competitionTeams()->exists()) {
            app(DeclaredTeamRosterService::class)->provisionForEvent($this);
        }
    }

    /**
     * Provision official templates according to competition kind and optional selected subsets.
     *
     * @param  list<string>|null  $selectedSports
     * @param  list<string>|null  $selectedCulturals
     */
    public function provisionOfficialTemplates(
        ?string $competitionKind = null,
        ?array $selectedSports = null,
        ?array $selectedCulturals = null,
    ): void {
        if ($this->competition_ruleset !== self::RULESET_CSPC_INTRAMURALS_2025) {
            return;
        }

        $kind = $competitionKind ?? $this->competition_kind;
        if (! $kind) {
            return;
        }

        $includesSports = in_array($kind, ['sports', 'sports_and_cultural'], true);
        $includesCultural = in_array($kind, ['cultural', 'sports_and_cultural'], true);

        if ($includesSports) {
            $existingSportEvents = $this->sportEvents()->withExists('matches')->get()->keyBy('sport_type');
            $existingSports = $existingSportEvents->keys()->all();
            $allowedSports = $selectedSports ?? ($existingSports !== [] ? $existingSports : null);

            foreach (CspcIntramuralsRules::getOfficialSportsTemplates() as $tpl) {
                if ($allowedSports !== null && ! in_array($tpl['sport_type'], $allowedSports, true)) {
                    continue;
                }

                $existingSport = $existingSportEvents->get($tpl['sport_type']);
                $preserveBasketballBracket = str_starts_with($tpl['sport_type'], 'Basketball') && $existingSport?->matches_exists;

                $this->sportEvents()->updateOrCreate(
                    ['sport_type' => $tpl['sport_type']],
                    [
                        'format' => $tpl['format'],
                        'bracket_format' => $preserveBasketballBracket ? $existingSport->bracket_format : $tpl['bracket_format'],
                        'has_third_place_match' => $preserveBasketballBracket ? $existingSport->has_third_place_match : ($tpl['has_third_place_match'] ?? true),
                        'allow_draws' => $tpl['allow_draws'] ?? false,
                        'win_points' => $tpl['win_points'] ?? 3,
                        'draw_points' => $tpl['draw_points'] ?? 1,
                        'loss_points' => $tpl['loss_points'] ?? 0,
                        'tie_breakers' => $tpl['tie_breakers'] ?? SportEvent::TIE_BREAKERS,
                        'match_duration_minutes' => $tpl['match_duration_minutes'] ?? 60,
                        'sport_venue' => $tpl['default_venue'] ?? null,
                    ]
                );
            }

            if ($selectedSports !== null) {
                $this->sportEvents()
                    ->whereNotIn('sport_type', $selectedSports)
                    ->whereDoesntHave('matches')
                    ->delete();
            }
        }

        if ($includesCultural) {
            $existingCulturals = $this->culturalEvents()->pluck('cultural_type')->all();
            $allowedCulturals = $selectedCulturals ?? ($existingCulturals !== [] ? $existingCulturals : null);

            foreach (CspcIntramuralsRules::getOfficialCulturalTemplates() as $tpl) {
                if ($allowedCulturals !== null && ! in_array($tpl['cultural_type'], $allowedCulturals, true)) {
                    continue;
                }

                $this->culturalEvents()->updateOrCreate(
                    ['cultural_type' => $tpl['cultural_type']],
                    [
                        'venue' => $tpl['default_venue'] ?? null,
                    ]
                );
            }

            if ($selectedCulturals !== null) {
                $this->culturalEvents()
                    ->whereNotIn('cultural_type', $selectedCulturals)
                    ->whereDoesntHave('entries')
                    ->delete();
            }
        }

        if (($includesSports || $includesCultural) && $this->competitionTeams()->exists()) {
            app(DeclaredTeamRosterService::class)->provisionForEvent($this);
        }
    }

    /** Scope for published events visible to students. */
    public function scopePublished($query): void
    {
        $query->where('status', 'published');
    }

    /**
     * Resolve conclusion using status before the scheduled end timestamp.
     *
     * Draft/cancelled events are never concluded here; completed events always
     * are. Other statuses conclude only after a non-null end datetime is past.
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
     * Recalculate lifecycle status in memory after a schedule change.
     *
     * Leaves drafts/cancellations intact. The caller must save the model;
     * syncLifecycleStatuses() is the persisted bulk synchronization entry point.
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

    public function hasPublicCompetitionResults(): bool
    {
        return $this->category === 'competition'
            && in_array($this->status, ['published', 'ongoing', 'completed'], true);
    }

    public function publicCompetitionResultsUrl(): ?string
    {
        return $this->hasPublicCompetitionResults()
            ? route('events.public.results', ['event' => $this->share_slug])
            : null;
    }

    /**
     * Determine whether the event is actively accepting new registrations.
     */
    public function isAcceptingRegistrations(): bool
    {
        return (bool) ($this->accepts_registrations ?? true)
            && ! $this->hasConcluded()
            && in_array($this->status, ['published', 'ongoing'], true)
            && ($this->registration_deadline === null || ! $this->registration_deadline->isPast());
    }

    /**
     * Organizations can draft and enable evaluation while the event is published, ongoing, or completed.
     */
    public function canManageEvaluationForm(): bool
    {
        return in_array($this->status, ['published', 'ongoing', 'completed'], true);
    }

    /**
     * Students can submit when the form is accepting and the event has started.
     */
    public function isOpenForStudentEvaluation(): bool
    {
        if (! $this->canManageEvaluationForm()) {
            return false;
        }

        if ($this->start_datetime === null || $this->start_datetime->isFuture()) {
            return false;
        }

        return (bool) $this->evaluationForm?->is_active;
    }

    /**
     * Apply the form's evaluation-only attendance waiver.
     *
     * This waiver does not relax ParticipationCertificateService eligibility.
     */
    public function meetsEvaluationAttendanceRequirement(bool $hasAttendance): bool
    {
        return $hasAttendance || $this->evaluationForm?->allows_evaluation_without_attendance === true;
    }

    /**
     * Persist a concluded-event schedule edit, reapplying approval and lifecycle.
     *
     * Material changes to verified events require resubmission (draft/
     * not_submitted). Only changes retaining verification can reopen directly
     * when their revised schedule permits it.
     *
     * @param  array{start_datetime: mixed, end_datetime: mixed, venue?: mixed, location_url?: mixed}  $attributes
     */
    public function reschedule(array $attributes): void
    {
        $incoming = [
            'schedule_mode' => $attributes['schedule_mode'] ?? $this->schedule_mode,
            'schedule_days' => $attributes['schedule_days'] ?? $this->scheduleDaysPayload(),
            'start_datetime' => $attributes['start_datetime'],
            'end_datetime' => $attributes['end_datetime'],
            'games_start_date' => array_key_exists('games_start_date', $attributes) ? $attributes['games_start_date'] : $this->games_start_date,
            'venue' => array_key_exists('venue', $attributes) ? $attributes['venue'] : $this->venue,
            'location_url' => array_key_exists('location_url', $attributes) ? $attributes['location_url'] : $this->location_url,
        ];
        $material = EventVerification::materialFieldsChanged($this, $incoming);
        $this->fill($incoming);

        if ($material && $this->verification_status === EventVerification::VERIFIED) {
            $this->verification_status = EventVerification::NOT_SUBMITTED;
            $this->status = 'draft';
            $this->save();

            return;
        }

        $this->applyScheduleLifecycleStatus();

        if ($this->verification_status !== EventVerification::VERIFIED
            && in_array($this->status, ['published', 'ongoing'], true)) {
            $this->status = 'draft';
        }

        $this->save();
    }

    /**
     * Advance published/ongoing events whose end time has passed to completed,
     * and published events that have started to ongoing (notifying registrants once).
     *
     * Called from scheduled work and page controllers. Completion uses a bulk
     * update; start notification is guarded by a conditional published-to-ongoing
     * update so only the winning transition dispatches it. There is no enclosing
     * transaction covering all lifecycle updates and notification delivery.
     */
    public static function syncLifecycleStatuses(): void
    {
        $changed = static::query()
            ->whereIn('status', ['published', 'ongoing'])
            ->whereNotNull('end_datetime')
            ->where('end_datetime', '<', now())
            ->update(['status' => 'completed']);

        $starting = static::query()
            ->where('status', 'published')
            ->where('start_datetime', '<=', now())
            ->where(function ($query): void {
                $query->whereNull('end_datetime')
                    ->orWhere('end_datetime', '>=', now());
            })
            ->get();

        foreach ($starting as $event) {
            $transitioned = static::query()
                ->whereKey($event->id)
                ->where('status', 'published')
                ->update(['status' => 'ongoing']);

            if ($transitioned === 1) {
                $changed++;
                $event->status = 'ongoing';
                $event->notifyRegistrantsOfStart();
            }
        }

        if ($changed > 0) {
            AdminOverviewUpdated::dispatch();
        }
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

    public function isOpenToAllProgramsForDepartment(?string $departmentCode): bool
    {
        if ($departmentCode === null || empty($this->allowed_programs)) {
            return true;
        }

        $deptProgramCodes = CourseCatalog::programCodesForDepartmentCode($departmentCode);
        $restrictedDeptPrograms = array_intersect($deptProgramCodes, $this->allowed_programs);

        return empty($restrictedDeptPrograms);
    }

    public function allowsProgram(?string $departmentCode, ?string $course): bool
    {
        if ($this->isOpenToAllDepartments()) {
            return true;
        }

        if ($this->isOpenToAllProgramsForDepartment($departmentCode)) {
            return true;
        }

        if ($course === null) {
            return false;
        }

        $resolvedCode = CourseCatalog::resolveCode($course);
        $allowed = $this->allowed_programs ?? [];

        return in_array($resolvedCode, $allowed, true)
            || in_array($course, $allowed, true);
    }

    public function allowsStudent(Student $student): bool
    {
        $deptCode = Departments::resolveCode($student->department);

        if (! $this->allowsDepartment($deptCode)) {
            return false;
        }

        return $this->allowsProgram($deptCode, $student->course);
    }

    public function registrationBlockedReasonFor(?Student $student): ?string
    {
        if ($student === null || $this->allowsStudent($student)) {
            return null;
        }

        $deptCode = Departments::resolveCode($student->department);

        if (! $this->allowsDepartment($deptCode)) {
            return Departments::restrictionMessage($this->allowed_departments ?? []);
        }

        $allowedDeptPrograms = array_values(array_intersect(
            CourseCatalog::programCodesForDepartmentCode($deptCode),
            $this->allowed_programs ?? [],
        ));

        return Departments::restrictionMessage([$deptCode], $allowedDeptPrograms);
    }

    public function hasFee(): bool
    {
        return $this->fee !== null && (float) $this->fee > 0;
    }

    public function isDepartmentFeeExempt(?string $departmentCode): bool
    {
        if ($departmentCode === null || empty($this->fee_exempted_departments)) {
            return false;
        }

        $resolved = Departments::resolveCode($departmentCode) ?? $departmentCode;

        foreach ($this->fee_exempted_departments as $exemptedDept) {
            $exemptedResolved = Departments::resolveCode($exemptedDept) ?? $exemptedDept;
            if (strcasecmp($exemptedDept, $departmentCode) === 0 || strcasecmp($exemptedResolved, $resolved) === 0) {
                return true;
            }
        }

        return false;
    }

    public function isProgramFeeExempt(?string $departmentCode, ?string $course): bool
    {
        if (! $this->isDepartmentFeeExempt($departmentCode)) {
            return false;
        }

        if (empty($this->fee_exempted_programs)) {
            return true;
        }

        $canonicalDept = Departments::resolveCode($departmentCode) ?? $departmentCode;
        $deptProgramCodes = CourseCatalog::programCodesForDepartmentCode($canonicalDept);
        $restrictedDeptPrograms = array_intersect($deptProgramCodes, $this->fee_exempted_programs);

        if (empty($restrictedDeptPrograms)) {
            return true;
        }

        if ($course === null) {
            return false;
        }

        $resolvedCode = CourseCatalog::resolveCode($course);

        return in_array($resolvedCode, $this->fee_exempted_programs, true)
            || in_array($course, $this->fee_exempted_programs, true);
    }

    public function isStudentFeeExempt(?Student $student): bool
    {
        if ($student === null || ! $this->hasFee()) {
            return false;
        }

        $deptCode = Departments::resolveCode($student->department) ?? $student->department;

        return $this->isProgramFeeExempt($deptCode, $student->course);
    }

    /**
     * @return list<string>
     */
    public function feeExemptedProgramLabels(): array
    {
        if (empty($this->fee_exempted_programs)) {
            return [];
        }

        return array_values(array_map(
            fn (string $code) => CourseCatalog::nameForCode($code) ?? $code,
            $this->fee_exempted_programs,
        ));
    }

    /**
     * @return list<string>
     */
    public function allowedProgramLabels(): array
    {
        if (empty($this->allowed_programs)) {
            return [];
        }

        return array_values(array_map(
            fn (string $code) => CourseCatalog::nameForCode($code) ?? $code,
            $this->allowed_programs,
        ));
    }

    public function applyStudentRegistrationContext(Student $student): void
    {
        $this->can_register = $this->allowsStudent($student);
        $this->registration_blocked_reason = $this->registrationBlockedReasonFor($student);
        $this->is_fee_exempt = $this->isStudentFeeExempt($student);
        $this->effective_fee = $this->is_fee_exempt ? 0.0 : ((float) ($this->fee ?? 0.0));
    }

    /**
     * Notify students with an active registration for this event.
     *
     * @param  list<int>  $exceptStudentIds
     */
    public function notifyActiveRegistrants(Notification $notification, array $exceptStudentIds = []): void
    {
        $except = array_flip($exceptStudentIds);

        $students = $this->registrations()
            ->active()
            ->with('student')
            ->get()
            ->pluck('student')
            ->filter()
            ->reject(fn (Student $student): bool => isset($except[$student->id]))
            ->values();

        if ($students->isEmpty()) {
            return;
        }

        NotificationFacade::send($students, $notification);
    }

    public function notifyWhenEvaluationOpens(EvaluationForm $form, bool $wasActive): void
    {
        if ($wasActive || ! $form->is_active) {
            return;
        }

        $this->notifyActiveRegistrants(
            new EvaluationOpenedNotification($this),
            $form->responses()->pluck('student_id')->all(),
        );
    }

    public function notifyRegistrantsIfCancelled(): void
    {
        if ($this->status !== 'cancelled' || ! $this->wasChanged('status')) {
            return;
        }

        $this->notifyActiveRegistrants(new EventCancelledNotification($this));
    }

    public function notifyRegistrantsOfStart(): void
    {
        if ($this->archived_at !== null) {
            return;
        }

        $this->notifyActiveRegistrants(new EventStartedNotification($this));
    }

    /**
     * Capture the schedule fields students care about so a later change can be detected.
     *
     * @return array{mode: string, days: list<array{date:string,start_time:string,end_time:string}>, start: ?string, end: ?string, venue: ?string}
     */
    public function scheduleSnapshot(): array
    {
        return [
            'mode' => $this->schedule_mode,
            'days' => $this->scheduleDaysPayload(),
            'start' => $this->start_datetime?->toIso8601String(),
            'end' => $this->end_datetime?->toIso8601String(),
            'venue' => $this->venue,
        ];
    }

    /**
     * Tell active registrants when the dates or venue differ from an earlier snapshot.
     *
     * @param  array{mode: string, days: list<array{date:string,start_time:string,end_time:string}>, start: ?string, end: ?string, venue: ?string}  $previousSchedule
     */
    public function notifyRegistrantsIfRescheduled(array $previousSchedule): void
    {
        $demotedFromPublication = $this->status === 'draft'
            && $this->wasChanged('verification_status')
            && $this->verification_status === 'not_submitted';

        if (in_array($this->status, ['draft', 'cancelled'], true) && ! $demotedFromPublication) {
            return;
        }

        if ($this->scheduleSnapshot() === $previousSchedule) {
            return;
        }

        $this->notifyActiveRegistrants(new EventRescheduledNotification($this, $previousSchedule));
    }
}
