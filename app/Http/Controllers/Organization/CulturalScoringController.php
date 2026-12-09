<?php

namespace App\Http\Controllers\Organization;

use App\Events\CompetitionUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\FinalizeCulturalRankingsRequest;
use App\Http\Requests\Organization\StoreQuizScoreRequest;
use App\Http\Requests\Organization\UpdateCulturalParticipationRequest;
use App\Http\Resources\EventResource;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\CulturalScore;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;
use App\Support\CspcIntramuralsRules;
use App\Support\DeclaredTeamRosterService;
use App\Support\Departments;
use App\Support\IntramuralsParticipation;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CulturalScoringController extends Controller
{
    /**
     * Show cultural contest workspace with rubric, entries, and judge scorecards.
     */
    public function show(Request $request, Event $event, CulturalEvent $culturalEvent): Response|RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);
        abort_unless($culturalEvent->event_id === $event->id, 404);
        if ($culturalEvent->isSwiss()) {
            return to_route('organization.events.swiss.show', [$event, $culturalEvent]);
        }

        if ($event->competitionTeams()->exists()) {
            DeclaredTeamRosterService::provisionEntriesForCulturalEvent($culturalEvent);
        }

        $culturalEvent->refresh()->load([
            'entries' => fn ($query) => $query->orderBy('entry_number')->orderBy('id'),
            'entries.scores',
            'entries.students',
            'entries.competitionTeam',
        ]);

        $spec = $this->resolveSpec($event, $culturalEvent);
        $spec['max_score'] = collect($spec['criteria'])->sum('weight');

        $deptCodes = collect($event->allowed_departments ?: Departments::codes());
        foreach ($event->competitionTeams as $declaredTeam) {
            $code = Departments::resolveCode($declaredTeam->department)
                ?? Departments::resolveCode($declaredTeam->code)
                ?? Departments::resolveCode($declaredTeam->name)
                ?? ($declaredTeam->code ?: ($declaredTeam->department ?: $declaredTeam->name));
            if ($code && ! $deptCodes->contains($code)) {
                $deptCodes->push($code);
            }
        }

        $departments = $deptCodes
            ->map(fn (string $code) => [
                'code' => $code,
                'label' => Departments::label($code),
            ])
            ->values();

        return Inertia::render('organization/events/cultural-scoring', [
            'event' => new EventResource($event),
            'culturalEvent' => [
                'id' => $culturalEvent->id,
                'cultural_type' => $culturalEvent->cultural_type,
                'is_finalized' => $culturalEvent->isFinalized(),
                ...CspcIntramuralsRules::placementPointsData($culturalEvent->cultural_type, $culturalEvent->placement_points),
                'venue' => $culturalEvent->venue,
                'schedule' => $culturalEvent->schedule,
                'max_slots' => $culturalEvent->max_slots,
                'rules_guidelines' => $culturalEvent->rules_guidelines,
                'rubrics' => $culturalEvent->rubrics ?? [],
                'entries' => $culturalEvent->entries->map(fn (CulturalEntry $entry) => [
                    'id' => $entry->id,
                    'competition_team_id' => $entry->competition_team_id,
                    'competition_team_name' => $entry->competitionTeam?->name,
                    'competition_team_code' => $entry->competitionTeam?->code,
                    'competition_team_color' => $entry->competitionTeam?->color,
                    'department' => $entry->department,
                    'department_label' => Departments::label($entry->department),
                    'contestant_name' => $entry->contestant_name,
                    'entry_number' => $entry->entry_number,
                    'materials_submitted' => $entry->materials_submitted,
                    'deductions' => (float) $entry->deductions,
                    'deduction_details' => $entry->deduction_details,
                    'quiz_scores' => $entry->quiz_scores,
                    'final_score' => $entry->final_score !== null ? (float) $entry->final_score : null,
                    'rank' => $entry->rank,
                    'participation_status' => $entry->participation_status,
                    'result_label' => $entry->resultLabel($culturalEvent),
                    'points' => $entry->resultPoints($culturalEvent),
                    'notes' => $entry->notes,
                    'student_ids' => $entry->students->pluck('id')->values(),
                    'students' => $entry->students->map(fn (Student $student) => [
                        'id' => $student->id,
                        'name' => $student->name,
                        'student_number' => $student->student_number,
                        'department' => $student->department,
                    ])->values(),
                    'scores' => $entry->scores->map(fn (CulturalScore $score) => [
                        'id' => $score->id,
                        'judge_name' => $score->judge_name,
                        'criteria_scores' => $score->criteria_scores,
                        'subtotal' => (float) $score->subtotal,
                        'deductions' => (float) $score->deductions,
                        'total_score' => (float) $score->total_score,
                        'remarks' => $score->remarks,
                    ]),
                ]),
            ],
            'spec' => $spec,
            'departments' => $departments,
            'registeredStudents' => $event->registrations()
                ->active()
                ->with('student:id,name,department,student_number')
                ->get()
                ->map(fn ($registration) => $registration->student)
                ->filter()
                ->map(fn (Student $student) => [
                    'id' => $student->id,
                    'name' => $student->name,
                    'department' => $student->department,
                    'student_number' => $student->student_number,
                ])
                ->values(),
            'allCulturalEvents' => $event->culturalEvents()
                ->select(['id', 'event_id', 'cultural_type', 'venue', 'schedule'])
                ->orderBy('cultural_type')
                ->get()
                ->map(fn (CulturalEvent $ce) => [
                    'id' => $ce->id,
                    'cultural_type' => $ce->cultural_type,
                    'venue' => $ce->venue,
                    'schedule' => $ce->schedule,
                ])
                ->values(),
        ]);
    }

    /**
     * Store or update a department entry for this cultural competition.
     */
    public function storeEntry(Request $request, Event $event, CulturalEvent $culturalEvent): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);
        abort_if($culturalEvent->isSwiss(), 404, 'Use the Swiss tournament workspace for this category.');
        abort_unless($culturalEvent->event_id === $event->id, 404);

        $validated = $request->validate([
            'id' => ['nullable', 'exists:cultural_entries,id'],
            'department' => ['required', 'string'],
            'contestant_name' => ['nullable', 'string', 'max:255'],
            'entry_number' => ['nullable', 'integer', 'min:1'],
            'materials_submitted' => ['boolean'],
            'deductions' => ['nullable', 'numeric', 'min:0'],
            'deduction_details' => ['nullable', 'array'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'student_ids' => ['nullable', 'array'],
            'student_ids.*' => ['integer', 'distinct', 'exists:students,id'],
        ]);

        $studentIds = array_values(array_map('intval', $validated['student_ids'] ?? []));

        $entry = null;
        if (! empty($validated['id'])) {
            $entry = CulturalEntry::where('cultural_event_id', $culturalEvent->id)
                ->whereKey($validated['id'])
                ->first();
        }

        if (! $entry) {
            $entry = CulturalEntry::query()
                ->where('cultural_event_id', $culturalEvent->id)
                ->where('department', $validated['department'])
                ->first();
        }

        if ($culturalEvent->max_slots !== null && count($studentIds) > $culturalEvent->max_slots) {
            throw ValidationException::withMessages([
                'student_ids' => "This category allows at most {$culturalEvent->max_slots} participant slot(s).",
            ]);
        }

        if ($studentIds !== []) {
            $registeredIds = $event->registrations()
                ->active()
                ->whereIn('student_id', $studentIds)
                ->pluck('student_id')
                ->all();

            foreach (array_diff($studentIds, $registeredIds) as $studentId) {
                throw ValidationException::withMessages([
                    'student_ids' => "Student {$studentId} is not registered for this event.",
                ]);
            }

            if (in_array($validated['department'], Departments::codes(), true)) {
                $mismatched = Student::query()
                    ->whereKey($studentIds)
                    ->where('department', '!=', $validated['department'])
                    ->pluck('id');

                if ($mismatched->isNotEmpty()) {
                    throw ValidationException::withMessages([
                        'student_ids' => 'Selected students must belong to the entry department.',
                    ]);
                }
            }

            $alreadyEntered = CulturalEntry::query()
                ->where('cultural_event_id', $culturalEvent->id)
                ->when($entry !== null, fn ($query) => $query->whereKeyNot($entry->id))
                ->whereHas('students', fn ($query) => $query->whereKey($studentIds))
                ->exists();

            if ($alreadyEntered) {
                throw ValidationException::withMessages([
                    'student_ids' => 'One or more selected students are already entered in this cultural event.',
                ]);
            }

            $existingIds = $entry?->students()->pluck('students.id')->all() ?? [];
            $validator = validator($validated, []);
            IntramuralsParticipation::validate(
                $validator,
                $event,
                array_values(array_diff($studentIds, $existingIds)),
                'student_ids',
                $entry?->id,
            );

            if ($validator->errors()->isNotEmpty()) {
                throw new ValidationException($validator);
            }
        }

        $contestantName = trim((string) ($validated['contestant_name'] ?? ''));
        if ($contestantName === '') {
            if ($studentIds !== []) {
                $firstStudent = Student::find($studentIds[0]);
                $contestantName = $firstStudent?->name ?? 'TBD';
            } else {
                $contestantName = 'TBD';
            }
        }

        $declaredTeam = $entry?->competitionTeam;
        if (! $declaredTeam) {
            $resolvedCode = Departments::resolveCode($validated['department']);
            $declaredTeam = $event->competitionTeams()
                ->where(function ($query) use ($validated, $resolvedCode) {
                    $query->where('department', $validated['department'])
                        ->orWhere('name', $validated['department'])
                        ->when($resolvedCode, function ($q) use ($resolvedCode) {
                            $q->orWhere('department', $resolvedCode)
                                ->orWhere('code', $resolvedCode);
                        });
                })
                ->first();
        }

        DB::transaction(function () use ($culturalEvent, $validated, $entry, $declaredTeam, $contestantName, $studentIds): void {
            $category = CulturalEvent::query()->lockForUpdate()->findOrFail($culturalEvent->id);
            $entry = CulturalEntry::updateOrCreate(
                [
                    'cultural_event_id' => $culturalEvent->id,
                    'department' => $validated['department'],
                ],
                [
                    'competition_team_id' => $entry?->competition_team_id ?? $declaredTeam?->id,
                    'contestant_name' => $contestantName,
                    'entry_number' => $validated['entry_number'] ?? ($entry?->entry_number ?? null),
                    'materials_submitted' => $validated['materials_submitted'] ?? ($contestantName !== 'TBD'),
                    'deductions' => $validated['deductions'] ?? ($entry?->deductions ?? 0),
                    'deduction_details' => $validated['deduction_details'] ?? ($entry?->deduction_details ?? null),
                    'notes' => $validated['notes'] ?? ($entry?->notes ?? null),
                ]
            );

            if (array_key_exists('student_ids', $validated)) {
                $existingStudentIds = $entry->students()->pluck('students.id')->map(fn ($id): int => (int) $id)->sort()->values()->all();
                $nextStudentIds = collect($studentIds)->sort()->values()->all();
                if ($existingStudentIds !== $nextStudentIds) {
                    $category->update(['finalized_at' => null]);
                }
                $entry->students()->sync($studentIds);
            }

            $entry->calculateFinalScore();
        });

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', "Entry for {$validated['department']} saved.");
    }

    /**
     * Record a judge scorecard for an entry.
     */
    public function storeScore(Request $request, Event $event, CulturalEvent $culturalEvent, CulturalEntry $entry): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);
        abort_if($culturalEvent->isSwiss(), 404, 'Use the Swiss tournament workspace for this category.');
        abort_unless(
            $culturalEvent->event_id === $event->id
            && $entry->cultural_event_id === $culturalEvent->id,
            404,
        );

        $spec = ! empty($culturalEvent->rubrics)
            ? $this->resolveSpec($event, $culturalEvent)
            : (CspcIntramuralsRules::culturalEventSpecs()[$culturalEvent->cultural_type] ?? null);
        abort_if($spec === null || empty($spec['criteria']), 422, 'No confirmed scoring rubric is available for this event.');
        abort_if(! empty($spec['rounds']), 422, 'This contest is scored by round, not by judges.');
        $criteria = collect($spec['criteria'])->keyBy('name');

        $validated = $request->validate([
            'judge_name' => ['required', 'string', 'max:255'],
            'criteria_scores' => ['required', 'array'],
            'criteria_scores.*' => ['required', 'numeric', 'min:0'],
            'deductions' => ['nullable', 'numeric', 'min:0'],
            'duration_seconds' => ['nullable', 'integer', 'min:0'],
            'word_count' => ['nullable', 'integer', 'min:0'],
            'stunt_violations' => ['nullable', 'integer', 'min:0'],
            'remarks' => ['nullable', 'string', 'max:1000'],
        ]);

        if (array_diff(array_keys($validated['criteria_scores']), $criteria->keys()->all()) !== []
            || array_diff($criteria->keys()->all(), array_keys($validated['criteria_scores'])) !== []) {
            throw ValidationException::withMessages([
                'criteria_scores' => 'Submit every approved criterion exactly once.',
            ]);
        }

        $subtotal = 0;
        foreach ($validated['criteria_scores'] as $criterionName => $score) {
            $maximum = (float) $criteria[$criterionName]['weight'];
            if ((float) $score > $maximum) {
                throw ValidationException::withMessages([
                    "criteria_scores.{$criterionName}" => "The maximum score for {$criterionName} is {$maximum}.",
                ]);
            }
            $subtotal += (float) $score;
        }

        $deductions = (float) ($validated['deductions'] ?? 0)
            + $this->automaticDeductions($spec['deductions'] ?? [], $validated);
        $totalScore = max(0, round($subtotal - $deductions, 2));

        CulturalScore::updateOrCreate(
            [
                'cultural_entry_id' => $entry->id,
                'judge_name' => $validated['judge_name'],
            ],
            [
                'criteria_scores' => $validated['criteria_scores'],
                'subtotal' => $subtotal,
                'deductions' => $deductions,
                'total_score' => $totalScore,
                'remarks' => $validated['remarks'] ?? null,
            ]
        );

        $entry->load('scores');
        $entry->calculateFinalScore();

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', "Score by {$validated['judge_name']} recorded.");
    }

    /**
     * Record Quiz Bowl round results. Points are computed from the official round values, never taken from the client.
     */
    public function storeQuizScore(StoreQuizScoreRequest $request, Event $event, CulturalEvent $culturalEvent, CulturalEntry $entry): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);
        abort_if($culturalEvent->isSwiss(), 404, 'Use the Swiss tournament workspace for this category.');
        abort_unless(
            $culturalEvent->event_id === $event->id
            && $entry->cultural_event_id === $culturalEvent->id,
            404,
        );

        $spec = CspcIntramuralsRules::culturalEventSpecs()[$culturalEvent->cultural_type] ?? null;
        $rounds = collect($spec['rounds'] ?? [])->keyBy('name');
        abort_if($rounds->isEmpty(), 422, 'This contest is not scored by quiz rounds.');

        $validated = $request->validated();
        $submitted = $validated['rounds'];

        if (array_diff(array_keys($submitted), $rounds->keys()->all()) !== []
            || array_diff($rounds->keys()->all(), array_keys($submitted)) !== []) {
            throw ValidationException::withMessages([
                'rounds' => 'Submit every quiz round exactly once.',
            ]);
        }

        $counts = [];
        $points = [];
        $roundTotal = 0;

        foreach ($rounds as $name => $round) {
            $correct = (int) $submitted[$name];

            if ($correct > (int) $round['questions']) {
                throw ValidationException::withMessages([
                    "rounds.{$name}" => "The {$name} round has only {$round['questions']} questions.",
                ]);
            }

            $counts[$name] = $correct;
            $points[$name] = $correct * (int) $round['points'];
            $roundTotal += $points[$name];
        }

        $tiebreak = round((float) ($validated['tiebreak_points'] ?? 0), 2);

        $entry->update([
            'quiz_scores' => [
                'rounds' => $counts,
                'points' => $points,
                'tiebreak_points' => $tiebreak,
                'total' => round($roundTotal + $tiebreak, 2),
            ],
        ]);

        $entry->calculateFinalScore();

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Quiz score recorded.');
    }

    /**
     * Confirm whether an entry participated in this cultural contest.
     */
    public function updateParticipation(UpdateCulturalParticipationRequest $request, Event $event, CulturalEvent $culturalEvent, CulturalEntry $entry): RedirectResponse
    {
        Gate::forUser(app(OrganizationContext::class)->organization())->authorize('update', $event);
        abort_unless(! $culturalEvent->isSwiss() && $culturalEvent->event_id === $event->id && $entry->cultural_event_id === $culturalEvent->id, 404);

        DB::transaction(function () use ($request, $culturalEvent, $entry): void {
            CulturalEvent::query()->lockForUpdate()->findOrFail($culturalEvent->id);
            $entry->refresh()->update($request->validated());
        });

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Participation confirmed. Review and finalize the category results.');
    }

    /**
     * Finalize cultural rankings through the configured scoring/rules workflow.
     *
     * This is an authorized mutation, not merely a UI sort; persisted participation
     * and an explicit participating podium selection determine finalization.
     */
    public function finalize(FinalizeCulturalRankingsRequest $request, Event $event, CulturalEvent $culturalEvent): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);
        abort_if($culturalEvent->isSwiss(), 404, 'Use the Swiss tournament workspace for this category.');
        abort_unless($culturalEvent->event_id === $event->id, 404);

        DB::transaction(function () use ($request, $culturalEvent): void {
            $category = CulturalEvent::query()->lockForUpdate()->findOrFail($culturalEvent->id);
            $entries = $category->entries()->lockForUpdate()->get();
            if ($entries->contains('participation_status', CulturalEntry::PARTICIPATION_PENDING)) {
                throw ValidationException::withMessages(['participation_status' => 'Confirm participation for every entry before finalizing.']);
            }

            $participants = $entries->where('participation_status', CulturalEntry::PARTICIPATED);
            $podiumIds = array_map('intval', $request->validated('podium_entry_ids'));
            $requiredCount = min(3, $participants->count());
            if (count($podiumIds) !== $requiredCount || collect($podiumIds)->diff($participants->modelKeys())->isNotEmpty()) {
                throw ValidationException::withMessages(['podium_entry_ids' => "Select {$requiredCount} distinct participating entries in place order."]);
            }

            $category->entries()->update(['rank' => null]);
            foreach ($podiumIds as $index => $entryId) {
                $category->entries()->whereKey($entryId)->update(['rank' => $index + 1]);
            }
            $category->update(['finalized_at' => now()]);
        });

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Cultural contest scores and rankings finalized.');
    }

    /**
     * @param  array<string, mixed>  $rules
     * @param  array<string, mixed>  $validated
     */
    private function automaticDeductions(array $rules, array $validated): float
    {
        $deductions = 0.0;
        $duration = $validated['duration_seconds'] ?? null;

        if ($duration !== null && isset($rules['min_seconds'], $rules['max_seconds'])) {
            if ($duration < $rules['min_seconds']) {
                $deductions += isset($rules['undertime_penalty'])
                    ? (float) $rules['undertime_penalty']
                    : ceil(($rules['min_seconds'] - $duration) / 30)
                        * (float) ($rules['rate_per_30s'] ?? $rules['time_penalty_rate_per_30s'] ?? 0);
            } elseif ($duration > $rules['max_seconds']) {
                $deductions += ceil(($duration - $rules['max_seconds']) / 30)
                    * (float) ($rules['rate_per_30s'] ?? $rules['time_penalty_rate_per_30s'] ?? 0);
            }
        }

        $wordCount = $validated['word_count'] ?? null;
        if (
            $wordCount !== null
            && isset($rules['min_words'], $rules['max_words'], $rules['word_count_penalty'])
            && ($wordCount < $rules['min_words'] || $wordCount > $rules['max_words'])
        ) {
            $deductions += (float) $rules['word_count_penalty'];
        }

        $deductions += (int) ($validated['stunt_violations'] ?? 0)
            * (float) ($rules['stunt_level_violation_penalty'] ?? 0);

        return $deductions;
    }

    /**
     * @return array<string, mixed>
     */
    private function resolveSpec(Event $event, CulturalEvent $culturalEvent): array
    {
        $hasCustomConfig = ! empty($culturalEvent->rubrics)
            || $culturalEvent->max_slots !== null
            || ($culturalEvent->rules_guidelines !== null && trim($culturalEvent->rules_guidelines) !== '');

        if ($hasCustomConfig) {
            $criteria = ! empty($culturalEvent->rubrics) && is_array($culturalEvent->rubrics)
                ? array_values(array_map(fn (array $rubric): array => [
                    'name' => (string) ($rubric['name'] ?? ''),
                    'weight' => (float) ($rubric['weight'] ?? 0),
                ], $culturalEvent->rubrics))
                : [
                    ['name' => 'Performance & Execution', 'weight' => 50],
                    ['name' => 'Creativity & Interpretation', 'weight' => 30],
                    ['name' => 'Overall Appeal', 'weight' => 20],
                ];

            return [
                ...(CspcIntramuralsRules::culturalEventSpecs()[$culturalEvent->cultural_type] ?? []),
                'category' => $event->competition_kind === 'custom' ? 'Custom Category' : 'Cultural',
                'general_tier' => null,
                'participants' => $culturalEvent->max_slots !== null ? [
                    'student' => (int) $culturalEvent->max_slots,
                    'min_student' => 1,
                    'student_coach' => 0,
                    'faculty_coach' => 0,
                ] : null,
                'rules_guidelines' => $culturalEvent->rules_guidelines,
                'criteria' => $criteria,
                'deductions' => [],
            ];
        }

        $allSpecs = CspcIntramuralsRules::culturalEventSpecs();

        return $allSpecs[$culturalEvent->cultural_type] ?? [
            'category' => $event->competition_kind === 'custom' ? 'Custom Category' : 'Cultural',
            'general_tier' => null,
            'criteria' => [
                ['name' => 'Performance & Execution', 'weight' => 50],
                ['name' => 'Creativity & Interpretation', 'weight' => 30],
                ['name' => 'Overall Appeal', 'weight' => 20],
            ],
            'deductions' => [],
            'confirmation_required' => 'No approved SIKLAB rubric is available for this event type.',
        ];
    }
}
