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
        $contestInfo = CspcIntramuralsRules::culturalContestInfo($this->cultural_type);
        $isFinalized = $this->relationLoaded('entries')
            && $this->entries->isNotEmpty()
            && $this->entries->contains(fn (CulturalEntry $entry): bool => $entry->rank !== null);

        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'cultural_type' => $this->cultural_type,
            'venue' => $this->venue,
            'schedule' => $this->schedule,
            'category' => $contestInfo['category'],
            'participants' => $contestInfo['participants'],
            'info' => $contestInfo['info'],
            'points_table' => $contestInfo['points_table'],
            'is_finalized' => $isFinalized,
            'entries' => $this->whenLoaded('entries', fn () => $this->entries->map(fn (CulturalEntry $entry): array => [
                'id' => $entry->id,
                'cultural_event_id' => $entry->cultural_event_id,
                'department' => $entry->department,
                'department_label' => Departments::label($entry->department),
                'contestant_name' => $entry->contestant_name,
                'entry_number' => $entry->entry_number,
                'final_score' => $entry->final_score !== null ? (float) $entry->final_score : null,
                'rank' => $entry->rank,
                'points' => $isFinalized && $entry->rank !== null
                    ? CspcIntramuralsRules::getGeneralPoints($this->cultural_type, $entry->rank)
                    : null,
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
