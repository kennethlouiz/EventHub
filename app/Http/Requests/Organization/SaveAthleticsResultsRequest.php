<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\AthleticsResult;
use App\Models\SportEvent;
use App\Support\AthleticsResultNormalizer;
use App\Support\CspcIntramuralsRules;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SaveAthleticsResultsRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * @var list<array{sport_team_id: int, sport_team_member_id: int|null, status: string, place: int|null, mark: float|null}>
     */
    private array $normalizedResults = [];

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'discipline' => ['required', 'string', Rule::in([
                ...array_keys(CspcIntramuralsRules::ATHLETICS_DISCIPLINES),
                CspcIntramuralsRules::ATHLETICS_PLAYOFF,
            ])],
            'results' => ['present', 'array', 'max:60'],
            'results.*.sport_team_id' => ['required', 'integer'],
            'results.*.sport_team_member_id' => ['nullable', 'integer'],
            'results.*.status' => ['required', Rule::in(AthleticsResult::STATUSES)],
            'results.*.place' => ['nullable', 'integer', 'min:1', 'max:200'],
            'results.*.mark' => ['nullable', 'numeric', 'gt:0', 'max:99999'],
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

                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                if (! CspcIntramuralsRules::isAthletics($sportEvent->sport_type)) {
                    $validator->errors()->add('discipline', 'Results can only be recorded for athletics events.');

                    return;
                }

                $outcome = app(AthleticsResultNormalizer::class)->normalize(
                    $sportEvent,
                    (string) $this->input('discipline'),
                    (array) $this->input('results', []),
                );

                foreach ($outcome['errors'] as $key => $message) {
                    $validator->errors()->add($key, $message);
                }

                $this->normalizedResults = $outcome['rows'];
            },
        ];
    }

    /**
     * Results with places resolved, ready to persist.
     *
     * @return list<array{sport_team_id: int, sport_team_member_id: int|null, status: string, place: int|null, mark: float|null}>
     */
    public function normalizedResults(): array
    {
        return $this->normalizedResults;
    }
}
