<?php

namespace App\Http\Requests\Organization;

use App\Models\SportEvent;
use App\Models\SportMatch;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSportMatchRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user('organization') !== null;
    }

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
        ];
    }
}
