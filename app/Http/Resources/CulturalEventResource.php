<?php

namespace App\Http\Resources;

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\CulturalScore;
use App\Support\CspcIntramuralsRules;
use App\Support\Departments;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin CulturalEvent
 */
class CulturalEventResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $isStudentView = $request->routeIs('student.*');
        if ($this->isSwiss()) {
            $tournament = $this->swissTournament;

            return [
                'id' => $this->id, 'event_id' => $this->event_id, 'cultural_type' => $this->cultural_type,
                'competition_format' => 'swiss', 'venue' => $this->venue, 'schedule' => $this->schedule,
                'max_slots' => null, 'rules_guidelines' => $this->rules_guidelines, 'rubrics' => [],
                'category' => 'Campus Swiss', 'participants' => null, 'info' => [], 'points_table' => [], 'entries' => [],
                'is_finalized' => $tournament?->status === 'finalized',
                'swiss' => $tournament === null ? null : [
                    ...$tournament->configuration, 'revision' => $isStudentView ? null : $tournament->revision,
                    'state' => $tournament->status, 'locked' => $tournament->hasPublishedRounds(),
                    'completed_rounds' => $tournament->rounds()->where('status', 'completed')->count(),
                ],
                'workspace_url' => route($isStudentView ? 'student.events.swiss.show' : 'organization.events.swiss.show', [$this->event_id, $this->id]),
            ];
        }
        $contestInfo = CspcIntramuralsRules::culturalContestInfo($this->cultural_type);
        $isFinalized = $this->isFinalized();

        $hasCustomConfig = $this->max_slots !== null
            || ($this->rules_guidelines !== null && trim($this->rules_guidelines) !== '')
            || ! empty($this->rubrics);

        $participants = $hasCustomConfig
            ? ($this->max_slots !== null ? [
                'student' => (int) $this->max_slots,
                'student_coach' => 0,
                'faculty_coach' => 0,
            ] : null)
            : $contestInfo['participants'];

        $info = $contestInfo['info'];
        if ($hasCustomConfig) {
            $info = [];
            if ($this->max_slots !== null) {
                $info[] = [
                    'label' => 'Allotted Slots',
                    'value' => "{$this->max_slots} slot(s) allotted",
                ];
            }
            if ($this->rules_guidelines !== null && trim($this->rules_guidelines) !== '') {
                $info[] = [
                    'label' => 'Rules & Guidelines',
                    'value' => $this->rules_guidelines,
                ];
            }
            if (! empty($this->rubrics) && is_array($this->rubrics)) {
                $rubricSummary = collect($this->rubrics)
                    ->map(fn (array $r): string => ($r['name'] ?? '').' ('.($r['weight'] ?? 0).'%)')
                    ->implode(' · ');
                $info[] = [
                    'label' => 'Rubrics / Judging Criteria',
                    'value' => $rubricSummary,
                ];
            }
        }

        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'competition_format' => 'judged',
            'cultural_type' => $this->cultural_type,
            ...CspcIntramuralsRules::placementPointsData($this->cultural_type, $this->placement_points),
            'venue' => $this->venue,
            'schedule' => $this->schedule,
            'max_slots' => $this->max_slots,
            'rules_guidelines' => $this->rules_guidelines,
            'rubrics' => $this->rubrics ?? [],
            'category' => $hasCustomConfig ? 'Custom Category' : $contestInfo['category'],
            'participants' => $participants,
            'info' => $info,
            'points_table' => CspcIntramuralsRules::placementPointsRows(array_intersect_key(
                CspcIntramuralsRules::generalPointsTable($this->cultural_type, $this->placement_points) ?? [],
                array_flip(['champion', 'first_runner_up', 'second_runner_up', 'participation']),
            )),
            'is_finalized' => $isFinalized,
            'entries' => $this->whenLoaded('entries', fn () => $this->entries->map(fn (CulturalEntry $entry): array => [
                'id' => $entry->id,
                'cultural_event_id' => $entry->cultural_event_id,
                'department' => $entry->department,
                'department_label' => Departments::label($entry->department),
                'contestant_name' => $entry->contestant_name,
                'entry_number' => $entry->entry_number,
                'final_score' => $entry->final_score !== null ? (float) $entry->final_score : null,
                'rank' => $isFinalized ? $entry->rank : null,
                'participation_status' => $entry->participation_status,
                'result_label' => $entry->resultLabel($this->resource),
                'points' => $isFinalized ? $entry->resultPoints($this->resource) : null,
                ...($isStudentView ? [] : [
                    'materials_submitted' => (bool) $entry->materials_submitted,
                    'deductions' => (float) ($entry->deductions ?? 0),
                    'deduction_details' => $entry->deduction_details,
                    'notes' => $entry->notes,
                    'scores' => $entry->relationLoaded('scores') ? $entry->scores->map(fn (CulturalScore $s): array => [
                        'id' => $s->id,
                        'judge_name' => $s->judge_name,
                        'criteria_scores' => $s->criteria_scores,
                        'subtotal' => (float) $s->subtotal,
                        'deductions' => (float) $s->deductions,
                        'total_score' => (float) $s->total_score,
                        'remarks' => $s->remarks,
                    ])->values()->all() : [],
                ]),
            ])->values()->all()),
        ];
    }
}
