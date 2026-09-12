<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\SportScheduleConflictValidator;
use App\Support\SportScoring\SportScoringEngine;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateSportMatchRequest extends FormRequest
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
            'status' => ['nullable', Rule::in(SportMatch::STATUSES)],
            'home_score' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'away_score' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'result_type' => ['nullable', Rule::in([
                SportMatch::RESULT_NORMAL,
                SportMatch::RESULT_FORFEIT,
            ])],
            'awarded_winner_team_id' => [
                'nullable',
                'integer',
                Rule::exists('sport_teams', 'id')->where('sport_event_id', $sportEvent->id),
            ],
            'score_details' => ['nullable', 'array'],
        ];
    }

    /**
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                /** @var SportEvent $sportEvent */
                $sportEvent = $this->route('sportEvent');
                /** @var SportMatch $match */
                $match = $this->route('match');
                $status = $this->input('status', $match->status);
                $resultType = $this->input('result_type', $match->result_type);

                if ($match->isPlayoff()) {
                    foreach ([
                        'home_team_id' => $match->home_team_id,
                        'away_team_id' => $match->away_team_id,
                    ] as $field => $currentValue) {
                        if (
                            array_key_exists($field, $this->all())
                            && (string) $this->input($field) !== (string) $currentValue
                        ) {
                            $validator->errors()->add(
                                $field,
                                'Generated playoff participant slots cannot be changed.',
                            );
                        }
                    }
                }

                if ($match->status === SportMatch::STATUS_COMPLETED) {
                    foreach ([
                        'home_team_id' => $match->home_team_id,
                        'away_team_id' => $match->away_team_id,
                        'round' => $match->round,
                        'venue' => $match->venue,
                        'status' => $match->status,
                        'home_score' => $match->home_score,
                        'away_score' => $match->away_score,
                        'result_type' => $match->result_type,
                        'awarded_winner_team_id' => $match->awarded_winner_team_id,
                    ] as $field => $currentValue) {
                        if (
                            array_key_exists($field, $this->all())
                            && (string) $this->input($field) !== (string) $currentValue
                        ) {
                            $validator->errors()->add(
                                $field,
                                'Completed game results cannot be changed after advancement.',
                            );
                        }
                    }

                    $requestedScheduledAt = $this->input('scheduled_at');
                    $requestedTimestamp = $requestedScheduledAt === null
                        ? null
                        : CarbonImmutable::parse($requestedScheduledAt)->getTimestamp();

                    if (
                        array_key_exists('scheduled_at', $this->all())
                        && $requestedTimestamp !== $match->scheduled_at?->getTimestamp()
                    ) {
                        $validator->errors()->add(
                            'scheduled_at',
                            'Completed game schedules cannot be changed after advancement.',
                        );
                    }

                    if ($validator->errors()->isNotEmpty()) {
                        return;
                    }
                }

                $scheduleFields = ['home_team_id', 'away_team_id', 'scheduled_at', 'venue'];
                $checksSchedule = collect($scheduleFields)->contains(
                    fn (string $field): bool => array_key_exists($field, $this->all()),
                );
                $conflicts = $checksSchedule
                    ? app(SportScheduleConflictValidator::class)->conflicts(
                        $sportEvent,
                        array_key_exists('home_team_id', $this->all())
                            ? ($this->integer('home_team_id') ?: null)
                            : $match->home_team_id,
                        array_key_exists('away_team_id', $this->all())
                            ? ($this->integer('away_team_id') ?: null)
                            : $match->away_team_id,
                        array_key_exists('scheduled_at', $this->all())
                            ? $this->input('scheduled_at')
                            : $match->scheduled_at,
                        array_key_exists('venue', $this->all())
                            ? $this->input('venue')
                            : $match->venue,
                        $match->id,
                    )
                    : [];

                foreach ($conflicts as $conflict) {
                    $validator->errors()->add('scheduled_at', $conflict);
                }

                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                if ($status !== SportMatch::STATUS_COMPLETED) {
                    if ($resultType === SportMatch::RESULT_FORFEIT) {
                        $validator->errors()->add(
                            'result_type',
                            'A forfeit result must complete the game.',
                        );
                    }

                    return;
                }

                $homeScore = $this->input('home_score', $match->home_score);
                $awayScore = $this->input('away_score', $match->away_score);
                $scoreDetails = $this->input('score_details', $match->score_details);

                if (is_array($scoreDetails) && ! empty($scoreDetails)) {
                    $computed = app(SportScoringEngine::class)
                        ->computeSummary($sportEvent->sport_type, $scoreDetails, $homeScore, $awayScore);
                    if ($homeScore === null) {
                        $homeScore = $computed['home_score'];
                    }
                    if ($awayScore === null) {
                        $awayScore = $computed['away_score'];
                    }
                }

                if ($resultType === SportMatch::RESULT_FORFEIT) {
                    $winnerId = $this->integer('awarded_winner_team_id');

                    if (! in_array($winnerId, [$match->home_team_id, $match->away_team_id], true)) {
                        $validator->errors()->add(
                            'awarded_winner_team_id',
                            'Select one of the match participants as the forfeit winner.',
                        );
                    }

                    return;
                }

                if ($homeScore === null || $awayScore === null) {
                    $validator->errors()->add('home_score', 'Both scores are required to finish a game.');

                    return;
                }

                if (
                    (! $sportEvent->allow_draws
                        || $sportEvent->bracket_format === 'single_elimination'
                        || $match->isPlayoff())
                    && (int) $homeScore === (int) $awayScore
                ) {
                    $validator->errors()->add('away_score', 'This game must have a winner.');
                }
            },
        ];
    }
}
