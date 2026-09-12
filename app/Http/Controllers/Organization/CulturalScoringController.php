<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\CulturalScore;
use App\Models\Event;
use App\Models\Organization;
use App\Support\CspcIntramuralsRules;
use App\Support\Departments;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CulturalScoringController extends Controller
{
    /**
     * Show cultural contest workspace with rubric, entries, and judge scorecards.
     */
    public function show(Request $request, Event $event, CulturalEvent $culturalEvent): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);

        $culturalEvent->load(['entries.scores', 'protests']);

        $allSpecs = CspcIntramuralsRules::culturalEventSpecs();
        $spec = $allSpecs[$culturalEvent->cultural_type] ?? [
            'category' => 'Cultural',
            'general_tier' => 'TIER_5',
            'criteria' => [
                ['name' => 'Performance & Execution', 'weight' => 50],
                ['name' => 'Creativity & Interpretation', 'weight' => 30],
                ['name' => 'Overall Appeal', 'weight' => 20],
            ],
            'deductions' => [],
        ];

        $departments = collect($event->allowed_departments ?: Departments::CODES)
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
                'venue' => $culturalEvent->venue,
                'schedule' => $culturalEvent->schedule,
                'entries' => $culturalEvent->entries->map(fn (CulturalEntry $entry) => [
                    'id' => $entry->id,
                    'department' => $entry->department,
                    'department_label' => Departments::label($entry->department),
                    'contestant_name' => $entry->contestant_name,
                    'entry_number' => $entry->entry_number,
                    'materials_submitted' => $entry->materials_submitted,
                    'deductions' => (float) $entry->deductions,
                    'deduction_details' => $entry->deduction_details,
                    'final_score' => $entry->final_score !== null ? (float) $entry->final_score : null,
                    'rank' => $entry->rank,
                    'notes' => $entry->notes,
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
                'protests' => $culturalEvent->protests,
            ],
            'spec' => $spec,
            'departments' => $departments,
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

        $validated = $request->validate([
            'id' => ['nullable', 'exists:cultural_entries,id'],
            'department' => ['required', 'string'],
            'contestant_name' => ['required', 'string', 'max:255'],
            'entry_number' => ['nullable', 'integer', 'min:1'],
            'materials_submitted' => ['boolean'],
            'deductions' => ['nullable', 'numeric', 'min:0'],
            'deduction_details' => ['nullable', 'array'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $entry = CulturalEntry::updateOrCreate(
            [
                'cultural_event_id' => $culturalEvent->id,
                'department' => $validated['department'],
            ],
            [
                'contestant_name' => $validated['contestant_name'],
                'entry_number' => $validated['entry_number'] ?? null,
                'materials_submitted' => $validated['materials_submitted'] ?? true,
                'deductions' => $validated['deductions'] ?? 0,
                'deduction_details' => $validated['deduction_details'] ?? null,
                'notes' => $validated['notes'] ?? null,
            ]
        );

        $entry->calculateFinalScore();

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

        $validated = $request->validate([
            'judge_name' => ['required', 'string', 'max:255'],
            'criteria_scores' => ['required', 'array'],
            'criteria_scores.*' => ['required', 'numeric', 'min:0', 'max:100'],
            'deductions' => ['nullable', 'numeric', 'min:0'],
            'remarks' => ['nullable', 'string', 'max:1000'],
        ]);

        $subtotal = 0;
        foreach ($validated['criteria_scores'] as $score) {
            $subtotal += (float) $score;
        }

        $deductions = (float) ($validated['deductions'] ?? 0);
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

        return back()->with('toast_success', "Score by {$validated['judge_name']} recorded.");
    }

    /**
     * Finalize rankings for all entries in this cultural contest.
     */
    public function finalize(Request $request, Event $event, CulturalEvent $culturalEvent): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);

        $entries = $culturalEvent->entries()->with('scores')->get();

        foreach ($entries as $entry) {
            $entry->calculateFinalScore();
        }

        // Sort by final_score descending
        $ranked = $entries->sortByDesc('final_score')->values();

        foreach ($ranked as $index => $entry) {
            $entry->update(['rank' => $index + 1]);
        }

        return back()->with('toast_success', 'Cultural contest scores and rankings finalized.');
    }
}
