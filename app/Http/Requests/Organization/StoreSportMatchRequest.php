<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Support\SportScheduleConflictValidator;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Validator as ValidatorFactory;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Validate a scheduled match and its locked participant identities.
 *
 * Structural IDs are checked against the selected sport; after-validation guards
 * protect roster/discipline restrictions before fixture mutations proceed.
 */
class StoreSportMatchRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var SportEvent $sportEvent */
        $sportEvent = $this->route('sportEvent');

        return [
            'home_team_id' => [
                'nullable',
                'integer',
                Rule::exists('sport_teams', 'id')->where('sport_event_id', $sportEvent->id),
            ],
            'away_team_id' => [
                'nullable',
                'integer',
                'different:home_team_id',
                Rule::exists('sport_teams', 'id')->where('sport_event_id', $sportEvent->id),
            ],
            'round' => ['nullable', 'integer', 'min:1', 'max:64'],
            'scheduled_at' => ['nullable', 'date'],
            'venue' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in([SportMatch::STATUS_SCHEDULED])],
            'home_score' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'away_score' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'score_details' => ['nullable', 'array'],
        ];
    }

    public function validateLockedParticipants(SportEvent $sportEvent): void
    {
        $eligibleTeam = Rule::exists('sport_teams', 'id')
            ->where('sport_event_id', $sportEvent->id)
            ->whereNot('qualification_status', SportTeam::QUALIFICATION_DISQUALIFIED);

        ValidatorFactory::make($this->validated(), [
            'home_team_id' => ['nullable', $eligibleTeam],
            'away_team_id' => ['nullable', $eligibleTeam],
        ], [
            'home_team_id.exists' => 'Choose an eligible home participant in this category.',
            'away_team_id.exists' => 'Choose an eligible away participant in this category.',
        ])->validate();
    }

    /**
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $scoreDetails = $this->input('score_details');
                if (is_array($scoreDetails) && array_key_exists('entry_mode', $scoreDetails)) {
                    $validator->errors()->add('score_details', 'The score entry mode is set when saving a final score.');

                    return;
                }

                /** @var SportEvent $sportEvent */
                $sportEvent = $this->route('sportEvent');
                $conflicts = app(SportScheduleConflictValidator::class)->conflicts(
                    $sportEvent,
                    $this->integer('home_team_id') ?: null,
                    $this->integer('away_team_id') ?: null,
                    $this->input('scheduled_at'),
                    $this->input('venue'),
                );

                foreach ($conflicts as $conflict) {
                    $validator->errors()->add('scheduled_at', $conflict);
                }
            },
        ];
    }
}
