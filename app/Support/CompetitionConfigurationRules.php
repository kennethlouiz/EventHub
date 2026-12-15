<?php

namespace App\Support;

use App\Http\Requests\Organization\StoreEventRequest;
use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Extend event Form Request rules for nested activity formats, scoring, and Swiss settings.
 * Rules distinguish CSPC template competitions from configurable activity lists;
 * persistence and access checks remain in the request/controller/service workflow.
 */
class CompetitionConfigurationRules
{
    /**
     * Decode Swiss settings embedded as multipart JSON and normalize empty nested strings.
     * Invalid JSON is left unchanged so validation, rather than decoding, rejects it.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public static function decodeSwissInput(array $input): array
    {
        foreach (['sports', 'culturals'] as $key) {
            if (! is_array($input[$key] ?? null)) {
                continue;
            }
            foreach ($input[$key] as &$activity) {
                if (! is_array($activity) || ! is_string($activity['swiss'] ?? null)) {
                    continue;
                }
                $decoded = json_decode($activity['swiss'], true);
                if (is_array($decoded)) {
                    $activity['swiss'] = self::normalizeEmptyStrings($decoded);
                }
            }
            unset($activity);
        }

        return $input;
    }

    private static function normalizeEmptyStrings(array $values): array
    {
        return array_map(fn (mixed $value): mixed => is_array($value) ? self::normalizeEmptyStrings($value) : ($value === '' ? null : $value), $values);
    }

    /** @return array<string, array<string, mixed>> */
    public static function culturalDefaults(): array
    {
        $specs = CspcIntramuralsRules::culturalEventSpecs();
        $defaults = [];
        foreach (StoreEventRequest::allCulturalTypes() as $type) {
            $spec = $specs[$type] ?? [];
            $info = CspcIntramuralsRules::culturalContestInfo($type);
            $defaults[$type] = [
                'max_slots' => (string) ($spec['participants']['student'] ?? 1),
                'rules_guidelines' => collect($info['info'] ?? [])->map(fn (array $row): string => $row['label'].': '.$row['value'])->implode("\n"),
                'rubrics' => array_map(fn (array $criterion): array => ['name' => $criterion['name'], 'weight' => (string) $criterion['weight']], $spec['criteria'] ?? []),
                'uses_quiz_rounds' => ! empty($spec['rounds']),
            ];
        }

        return $defaults;
    }

    /**
     * Merge per-activity rules into the parent request without validating or saving it.
     * New Swiss sports are limited to recognized individual chess types outside the
     * CSPC template path; existing cultural Swiss categories retain their format.
     *
     * @param  array<string, mixed>  $rules
     * @return array<string, mixed>
     */
    public static function extend(FormRequest $request, array $rules): array
    {
        $official = $request->input('competition_ruleset') === Event::RULESET_CSPC_INTRAMURALS_2025;
        $kind = $request->input('competition_kind');
        $event = $request->route('event');
        $event = $event instanceof Event ? $event : null;
        $activities = ! $official && in_array($kind, ['sports', 'cultural', 'sports_and_cultural'], true);
        if ($activities) {
            foreach (['sports' => EventCompetitionSections::includesSports('competition', $kind), 'culturals' => EventCompetitionSections::includesCultural('competition', $kind)] as $key => $included) {
                if ($included) {
                    $rules[$key] = ['required', 'array', 'min:1', 'max:50'];
                }
            }
        }
        foreach ((array) $request->input('sports', []) as $index => $sport) {
            if (! is_array($sport)) {
                continue;
            }
            $prefix = "sports.$index";
            $chess = in_array($sport['sport_type'] ?? '', ['Chess', "Chess (Men's)", "Chess (Women's)", 'Chess (Open)'], true);
            $formats = StoreEventRequest::BRACKET_FORMATS;
            $rules["$prefix.bracket_format"] = ['nullable', Rule::in([...$formats, ...($activities && $chess ? ['swiss'] : [])])];
            $rules["$prefix.rules_guidelines"] = ['sometimes', 'nullable', 'string', 'max:10000'];
            if ($official) {
                $rules["$prefix.sport_type"] = ['required', 'string', Rule::in(StoreEventRequest::allSportTypes()), Rule::notIn(['Chess (Open)'])];
            }
            $existing = isset($sport['id']) ? $event?->sportEvents()->find($sport['id']) : null;
            $rules = self::placementPointsRules($rules, $prefix, $sport['sport_type'] ?? null, ($sport['bracket_format'] ?? $existing?->bracket_format) === 'swiss');
            if (($sport['bracket_format'] ?? null) === 'swiss') {
                $rules["$prefix.format"] = ['required', Rule::in(['individual'])];
                $rules["$prefix.rules_guidelines"] = [$existing?->isSwiss() ? 'sometimes' : 'required', 'required', 'string', 'max:10000'];
                $rules["$prefix.swiss"] = [$existing?->isSwiss() ? 'sometimes' : 'required', 'array'];
                if (isset($sport['swiss'])) {
                    $rules = array_replace($rules, SwissConfiguration::rules("$prefix.swiss."));
                }
                $rules["$prefix.playoff_format"] = ['sometimes', Rule::in(['none'])];
            } else {
                $rules["$prefix.swiss"] = ['prohibited'];
            }
        }
        foreach ((array) $request->input('culturals', []) as $index => $category) {
            if (! is_array($category)) {
                continue;
            }
            $prefix = "culturals.$index";
            $existing = isset($category['id']) ? $event?->culturalEvents()->find($category['id']) : null;
            $rules = self::placementPointsRules($rules, $prefix, $category['cultural_type'] ?? '', ($category['competition_format'] ?? $existing?->competition_format) === 'swiss');
            if ($existing?->isSwiss()) {
                $rules["$prefix.competition_format"] = ['sometimes', Rule::in(['swiss'])];
            } elseif ($kind === 'custom' || $activities) {
                $rules["$prefix.competition_format"] = ['sometimes', Rule::in(['judged'])];
                $rules["$prefix.swiss"] = ['prohibited'];
            }
            if ($activities) {
                $rules["$prefix.max_slots"] = ['sometimes', 'nullable', 'integer', 'min:1', 'max:500'];
                $rules["$prefix.rules_guidelines"] = ['sometimes', 'nullable', 'string', 'max:10000'];
                $rules["$prefix.rubrics"] = ['sometimes', 'nullable', 'array', 'min:1', 'max:20'];
                $rules["$prefix.rubrics.*.name"] = ['required', 'string', 'max:255', 'distinct'];
                $rules["$prefix.rubrics.*.weight"] = ['required', 'numeric', 'min:1', 'max:100'];
            }
        }

        return $rules;
    }

    /** @param array<string, mixed> $rules @return array<string, mixed> */
    private static function placementPointsRules(array $rules, string $prefix, mixed $type, bool $swiss): array
    {
        $keys = array_keys(CspcIntramuralsRules::generalPointsTable(is_string($type) ? $type : '') ?? CspcIntramuralsRules::TIER_5);
        $rules["$prefix.placement_points"] = $swiss
            ? ['prohibited']
            : ['sometimes', 'nullable', 'array:'.implode(',', $keys)];
        $rules["$prefix.placement_points.*"] = ['required', 'integer', 'min:0'];

        return $rules;
    }
}
