<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\SportEvent;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class FinalizeSportQualificationRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var SportEvent $sportEvent */
        $sportEvent = $this->route('sportEvent');
        $qualifierCount = max(1, (int) $sportEvent->playoff_qualifiers);

        return [
            'qualified_team_ids' => ['required', 'array', "size:{$qualifierCount}"],
            'qualified_team_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('sport_teams', 'id')->where('sport_event_id', $sportEvent->id),
            ],
        ];
    }
}
