<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\SwissPairing;
use App\Support\SwissConfiguration;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Select operation-specific Swiss input rules with an optimistic revision token.
 *
 * The request validates payload structure; SwissTournamentService rechecks the
 * locked tournament's revision, eligibility, pairing legality and state. A valid
 * request alone does not authorize a stale or finalized mutation.
 */
class SwissMutationRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    public function rules(): array
    {
        $rules = ['revision' => ['required', 'integer', 'min:0']];

        return array_replace($rules, match ($this->route('operation')) {
            'configuration' => [
                'swiss' => ['required', 'array'],
                ...SwissConfiguration::rules('swiss.'),
                'rules_guidelines' => ['required', 'string', 'max:10000'],
            ],
            'players' => ['student_id' => ['required', 'integer']],
            'seeds' => ['player_ids' => ['required', 'array', 'min:2', 'max:128'], 'player_ids.*' => ['integer', 'distinct']],
            'withdraw' => ['withdrawn' => ['required', 'boolean']],
            'draft' => [
                'pairings' => ['sometimes', 'array', 'min:1', 'max:64'],
                'pairings.*.white_player_id' => ['nullable', 'integer'],
                'pairings.*.black_player_id' => ['nullable', 'integer'],
                'pairings.*.bye_player_id' => ['nullable', 'integer'],
            ],
            'result' => ['result' => ['required', Rule::in(SwissPairing::RESULTS)], 'reason' => ['nullable', 'string', 'min:5', 'max:5000']],
            'ties' => [
                'decisions' => ['required', 'array', 'max:128'],
                'decisions.*.player_ids' => ['required', 'array', 'min:2', 'max:128'],
                'decisions.*.player_ids.*' => ['integer', 'distinct'],
                'decisions.*.reason' => ['required', 'string', 'min:5', 'max:5000'],
            ],
            'finalize' => ['reason' => ['nullable', 'string', 'min:5', 'max:5000']],
            'reopen' => ['reason' => ['required', 'string', 'min:5', 'max:5000']],
            default => [],
        });
    }
}
