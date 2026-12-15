<?php

namespace App\Support;

use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\SportEvent;
use App\Models\SwissAudit;
use App\Models\SwissPairing;
use App\Models\SwissTournament;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Own Campus Swiss roster, round, result, placement, and audit state transitions.
 *
 * Mutations lock the parent event and tournament inside a transaction, compare the
 * supplied revision, increment it, and record the acting workspace identity. A
 * finalized tournament rejects changes until explicitly reopened. Controllers must
 * authorize access before invoking this service.
 */
class SwissTournamentService
{
    /**
     * Create a tournament or revision-check an existing configuration update.
     * After first publication only round schedule/time control may change in the
     * configuration; pairing-affecting changes before publication discard drafts.
     * Capacity cannot fall below the roster count. Category rules are updated on
     * the existing-tournament branch, not the initial creation branch.
     *
     * @param  array<string, mixed>  $input
     */
    public function configure(CulturalEvent|SportEvent $category, array $input, ?int $revision = null): SwissTournament
    {
        return DB::transaction(function () use ($category, $input, $revision): SwissTournament {
            Event::query()->whereKey($category->event_id)->lockForUpdate()->firstOrFail();
            $tournament = $category->swissTournament()->lockForUpdate()->first();
            $rules = $input['rules_guidelines'] ?? $category->rules_guidelines;
            unset($input['rules_guidelines']);
            $configuration = SwissConfiguration::normalize(
                array_replace($tournament?->configuration ?? [], $input),
                $category->event,
                gamesStartDate: $category instanceof SportEvent ? $category->event->games_start_date?->format('Y-m-d') : null,
                completedRoundNumbers: $tournament?->rounds()->where('status', 'completed')->pluck('number')->all() ?? [],
            );
            if ($tournament === null) {
                $tournament = $category->swissTournament()->create(['configuration' => $configuration]);
                $this->audit($tournament, 'configuration_created', [], $configuration);

                return $tournament->refresh();
            }
            $this->mutate($tournament, $revision, 'configuration_updated', function (SwissTournament $locked) use ($configuration, $category, $rules): array {
                if ($locked->hasPublishedRounds()) {
                    $before = $locked->configuration;
                    unset($before['round_schedule'], $before['time_control']);
                    $after = $configuration;
                    unset($after['round_schedule'], $after['time_control']);
                    $this->require($before === $after, 'swiss', 'Format, rounds, capacity, scoring, and tie-breaks are locked after the first publication.');
                }
                $this->require($configuration['max_players'] >= $locked->players()->count(), 'swiss.max_players', 'Capacity cannot be less than the current roster.');
                $before = [...$locked->configuration, 'rules_guidelines' => $category->rules_guidelines];
                $category->update(['rules_guidelines' => $rules]);
                $pairingSettings = $locked->configuration;
                $updatedPairingSettings = $configuration;
                unset($pairingSettings['round_schedule'], $pairingSettings['time_control']);
                unset($updatedPairingSettings['round_schedule'], $updatedPairingSettings['time_control']);
                $locked->update(['configuration' => $configuration]);
                if ($pairingSettings !== $updatedPairingSettings) {
                    $this->invalidateDraft($locked);
                }

                return ['before' => $before, 'after' => [...$configuration, 'rules_guidelines' => $rules]];
            });

            return $tournament->refresh();
        });
    }

    public function summary(SwissTournament $tournament, bool $organizer = true): array
    {
        return [
            ...$tournament->configuration, 'revision' => $organizer ? $tournament->revision : null,
            'state' => $tournament->status, 'locked' => $tournament->hasPublishedRounds(),
            'completed_rounds' => $tournament->rounds()->where('status', 'completed')->count(),
            'players_count' => $tournament->players()->count(),
        ];
    }

    /** Add a unique confirmed event registrant before publication, snapshotting name/department. */
    public function addPlayer(SwissTournament $tournament, int $revision, int $studentId): void
    {
        $this->mutate($tournament, $revision, 'player_added', function (SwissTournament $locked) use ($studentId): array {
            $this->require(! $locked->hasPublishedRounds(), 'student_id', 'The roster is locked after Round 1 is published.');
            $this->require($locked->players()->count() < $locked->configuration['max_players'], 'student_id', 'This category has reached its maximum players.');
            $registration = EventRegistration::query()->where('event_id', $locked->owner()->event_id)
                ->where('student_id', $studentId)->where('status', 'registered')->with('student')->first();
            $this->require($registration?->student !== null, 'student_id', 'Choose a confirmed registrant of this event.');
            $this->require(! $locked->players()->where('student_id', $studentId)->exists(), 'student_id', 'This student is already entered in this category.');
            $player = $locked->players()->create([
                'student_id' => $studentId, 'event_registration_id' => $registration->id,
                'name' => $registration->student->name, 'department' => $registration->student->department,
                'seed' => ((int) $locked->players()->max('seed')) + 1,
            ]);
            $this->invalidateDraft($locked);

            return ['after' => $player->toArray()];
        });
    }

    /** @param list<int> $ids Complete roster order; seeds are one-based and locked after publication. */
    public function reorder(SwissTournament $tournament, int $revision, array $ids): void
    {
        $this->mutate($tournament, $revision, 'seeds_updated', function (SwissTournament $locked) use ($ids): array {
            $this->require(! $locked->hasPublishedRounds(), 'player_ids', 'Initial seed order is locked after publication.');
            $expected = $locked->players()->pluck('id')->all();
            $this->require($this->sameIds($ids, $expected), 'player_ids', 'Include each player from this category exactly once.');
            foreach ($ids as $index => $id) {
                $locked->players()->whereKey($id)->update(['seed' => $index + 1]);
            }
            $this->invalidateDraft($locked);

            return ['before' => $expected, 'after' => $ids];
        });
    }

    /** Toggle future pairing eligibility without erasing published results; discard unpublished drafts. */
    public function withdraw(SwissTournament $tournament, int $revision, int $playerId, bool $withdrawn): void
    {
        $this->mutate($tournament, $revision, 'withdrawal_updated', function (SwissTournament $locked) use ($playerId, $withdrawn): array {
            $player = $locked->players()->findOrFail($playerId);
            $before = $player->toArray();
            $player->update(['withdrawn' => $withdrawn]);
            $this->invalidateDraft($locked);

            return ['before' => $before, 'after' => $player->toArray()];
        });
    }

    public function removePlayer(SwissTournament $tournament, int $revision, int $playerId): void
    {
        $this->mutate($tournament, $revision, 'player_removed', function (SwissTournament $locked) use ($playerId): array {
            $this->require(! $locked->hasPublishedRounds(), 'player_id', 'Withdraw players after publication to preserve their results.');
            $player = $locked->players()->findOrFail($playerId);
            $before = $player->toArray();
            $this->invalidateDraft($locked);
            $player->delete();

            return ['before' => $before];
        });
    }

    /**
     * Replace the next unpublished draft with generated or manually supplied pairs.
     * Every active player must appear once, with exactly one nonrepeated bye for an
     * odd roster. Published games must be resolved first; round-one capacity must
     * support the planned no-repeat round count. Store a standings snapshot with it.
     *
     * @param  list<array{white_player_id?: ?int, black_player_id?: ?int, bye_player_id?: ?int}>|null  $manual
     */
    public function draft(SwissTournament $tournament, int $revision, ?array $manual = null): void
    {
        $this->mutate($tournament, $revision, 'pairing_draft_saved', function (SwissTournament $locked) use ($manual): array {
            $number = $this->nextRound($locked);
            $standings = $this->standings($locked);
            $active = array_values(array_filter($standings, fn ($row) => ! $row['withdrawn']));
            $this->require(count($active) >= 2, 'pairings', 'At least two active players are required.');
            if ($number === 1) {
                $feasible = count($active) % 2 === 0 ? count($active) - 1 : count($active);
                $this->require($locked->configuration['round_count'] <= $feasible, 'pairings', 'The roster is too small for this round count without repeat opponents. Add players or reduce rounds before publication.');
            }
            $pairs = $manual ?? app(SwissPairingGenerator::class)->generate($standings, $number);
            $this->validatePairs($standings, $pairs);
            $this->invalidateDraft($locked);
            $round = $locked->rounds()->create(['number' => $number, 'pairing_snapshot' => $standings]);
            foreach ($pairs as $index => $pair) {
                $round->pairings()->create([
                    'board' => $index + 1,
                    'white_player_id' => $pair['white_player_id'] ?? null,
                    'black_player_id' => $pair['black_player_id'] ?? null,
                    'bye_player_id' => $pair['bye_player_id'] ?? null,
                ]);
            }

            return ['after' => ['round' => $number, 'pairings' => $pairs]];
        });
    }

    /** Revalidate the current draft, publish it, award bye points, and activate the tournament. */
    public function publish(SwissTournament $tournament, int $revision, int $roundId): void
    {
        $this->mutate($tournament, $revision, 'round_published', function (SwissTournament $locked) use ($roundId): array {
            $round = $locked->rounds()->findOrFail($roundId);
            $this->require($round->status === 'draft' && $round->number === $this->nextRound($locked), 'round', 'Only the current pairing draft can be published.');
            $standings = $this->standings($locked);
            $this->validatePairs($standings, $round->pairings()->get()->toArray());
            if ($round->number === 1) {
                $count = count(array_filter($standings, fn ($row) => ! $row['withdrawn']));
                $this->require($locked->configuration['round_count'] <= ($count % 2 === 0 ? $count - 1 : $count), 'round', 'The roster is too small for the planned rounds.');
            }
            $round->update(['status' => 'published', 'published_at' => now()]);
            $round->pairings()->whereNotNull('bye_player_id')->update([
                'result' => 'bye', 'bye_points' => SwissConfiguration::units($locked->configuration['bye_points']),
            ]);
            $locked->update(['status' => 'active']);

            return ['after' => ['round_id' => $round->id, 'number' => $round->number]];
        });
    }

    /**
     * Record a published non-bye result in integer hundredth-points.
     * Changing an existing result requires a five-character correction reason.
     * Recompute round completion, discard drafts, and clear organizer tie decisions;
     * already published later rounds are retained rather than regenerated.
     */
    public function result(SwissTournament $tournament, int $revision, int $pairingId, string $result, ?string $reason): void
    {
        $this->mutate($tournament, $revision, 'result_recorded', function (SwissTournament $locked) use ($pairingId, $result, $reason): array {
            $pairing = SwissPairing::query()->whereHas('round', fn ($query) => $query->where('swiss_tournament_id', $locked->id))->findOrFail($pairingId);
            $round = $pairing->round;
            $this->require($round->published_at !== null && $pairing->bye_player_id === null, 'result', 'Only published, non-bye pairings accept results.');
            $this->require(in_array($result, SwissPairing::RESULTS, true), 'result', 'Choose a supported result.');
            if ($pairing->result !== null && $pairing->result !== $result) {
                $this->require(strlen(trim($reason ?? '')) >= 5, 'reason', 'Explain the correction (at least 5 characters).');
            }
            $before = $pairing->toArray();
            $config = $locked->configuration;
            $win = SwissConfiguration::units($config['win_points']);
            $draw = SwissConfiguration::units($config['draw_points']);
            $loss = SwissConfiguration::units($config['loss_points']);
            [$white, $black] = match ($result) {
                'white_win', 'white_forfeit_win' => [$win, $loss],
                'black_win', 'black_forfeit_win' => [$loss, $win],
                'draw' => [$draw, $draw],
                default => [$loss, $loss],
            };
            $pairing->update(['result' => $result, 'white_points' => $white, 'black_points' => $black]);
            $round->update(['status' => $round->pairings()->whereNull('result')->exists() ? 'published' : 'completed']);
            $this->invalidateDraft($locked);
            $locked->update(['tie_decisions' => null]);

            return ['before' => $before, 'after' => $pairing->toArray()];
        }, $reason);
    }

    /**
     * Save reasoned placing orders within current metric-equal groups only.
     *
     * @param  list<array{player_ids: list<int>, reason: string}>  $decisions
     */
    public function ties(SwissTournament $tournament, int $revision, array $decisions): void
    {
        $this->mutate($tournament, $revision, 'tie_decisions_recorded', function (SwissTournament $locked) use ($decisions): array {
            $groups = [];
            foreach ($this->standings($locked, false) as $row) {
                if ($row['tied']) {
                    $groups[$row['tie_key']][] = $row['id'];
                }
            }
            $seen = [];
            foreach ($decisions as &$decision) {
                $decision['player_ids'] = array_map('intval', $decision['player_ids']);
                $ids = array_map('intval', $decision['player_ids']);
                $key = $this->idKey($ids);
                $this->require(isset($groups[$key]) && $this->sameIds($ids, $groups[$key]) && ! isset($seen[$key]), 'decisions', 'Decide only within each current tied group, with every player exactly once.');
                $this->require(strlen(trim($decision['reason'])) >= 5, 'decisions', 'Every placing decision requires a reason.');
                $seen[$key] = true;
            }
            $before = $locked->tie_decisions;
            $locked->update(['tie_decisions' => $decisions]);

            return ['before' => $before ?? [], 'after' => $decisions];
        });
    }

    /**
     * Finalize after at least one completed round, no unresolved games, and resolved ties.
     * Finishing before the planned round count requires a reason; unpublished drafts
     * are discarded. This locks later mutations until a reasoned reopen operation.
     */
    public function finalize(SwissTournament $tournament, int $revision, ?string $reason): void
    {
        $this->mutate($tournament, $revision, 'tournament_finalized', function (SwissTournament $locked) use ($reason): array {
            $this->require(! $locked->rounds()->where('status', 'published')->exists(), 'finalize', 'Resolve every published game before finalizing.');
            $completed = $locked->rounds()->where('status', 'completed')->count();
            $this->require($completed > 0, 'finalize', 'Complete at least one round before finalizing.');
            $early = $completed < $locked->configuration['round_count'];
            $this->require(! $early || strlen(trim($reason ?? '')) >= 5, 'reason', 'An early finish requires a reason (at least 5 characters).');
            $this->require(! collect($this->standings($locked))->contains(fn ($row) => $row['tied']), 'decisions', 'Record organizer placing decisions for unresolved ties first.');
            $this->invalidateDraft($locked);
            $locked->update(['status' => 'finalized', 'finalized_at' => now(), 'finish_reason' => $early ? $reason : null]);

            return ['after' => ['completed_rounds' => $completed, 'planned_rounds' => $locked->configuration['round_count'], 'early' => $early]];
        }, $reason);
    }

    public function reopen(SwissTournament $tournament, int $revision, string $reason): void
    {
        $this->mutate($tournament, $revision, 'tournament_reopened', function (SwissTournament $locked) use ($reason): array {
            $this->require($locked->status === 'finalized', 'reopen', 'Only a finalized tournament can be reopened.');
            $this->require(strlen(trim($reason)) >= 5, 'reason', 'Explain why this tournament is being reopened.');
            $locked->update(['status' => 'active', 'finalized_at' => null, 'finish_reason' => null, 'tie_decisions' => null]);

            return [];
        }, $reason, true);
    }

    /**
     * Recompute published-game standings, including withdrawn players' historical results.
     * Points/Buchholz use hundredths; Sonneborn-Berger multiplies those units and
     * divides by 10,000 for display. Byes add points but no opponent/colour entry.
     * Opponent history includes published pending games; colour history includes only
     * played win/loss/draw results. Seed/ID make ordering deterministic but do not
     * resolve metric ties: tied ranks stay shared until organizer decisions apply.
     *
     * @return list<array<string, mixed>> Rows include internal pairing history and display metrics.
     */
    public function standings(SwissTournament $tournament, bool $applyDecisions = true): array
    {
        $rows = [];
        foreach ($tournament->players()->get() as $player) {
            $rows[$player->id] = [
                'id' => $player->id, 'student_id' => $player->student_id, 'name' => $player->name, 'department' => $player->department,
                'seed' => $player->seed, 'withdrawn' => $player->withdrawn, 'points_units' => 0,
                'buchholz_units' => 0, 'sonneborn_units' => 0, 'wins' => 0, 'opponents' => [], 'colours' => [], 'had_bye' => false,
            ];
        }
        $games = SwissPairing::query()->whereHas('round', fn ($query) => $query->where('swiss_tournament_id', $tournament->id)->whereNotNull('published_at'))
            ->with('round:id,number')->get()->sortBy(fn ($pairing) => [$pairing->round->number, $pairing->board])->values();
        foreach ($games as $game) {
            if ($game->bye_player_id !== null && isset($rows[$game->bye_player_id])) {
                $rows[$game->bye_player_id]['had_bye'] = true;
                $rows[$game->bye_player_id]['points_units'] += $game->bye_points;

                continue;
            }
            if (! isset($rows[$game->white_player_id], $rows[$game->black_player_id])) {
                continue;
            }
            $rows[$game->white_player_id]['opponents'][] = $game->black_player_id;
            $rows[$game->black_player_id]['opponents'][] = $game->white_player_id;
            if ($game->result === null) {
                continue;
            }
            $rows[$game->white_player_id]['points_units'] += $game->white_points;
            $rows[$game->black_player_id]['points_units'] += $game->black_points;
            if (in_array($game->result, ['white_win', 'white_forfeit_win'], true)) {
                $rows[$game->white_player_id]['wins']++;
            } elseif (in_array($game->result, ['black_win', 'black_forfeit_win'], true)) {
                $rows[$game->black_player_id]['wins']++;
            }
            if (in_array($game->result, ['white_win', 'black_win', 'draw'], true)) {
                $rows[$game->white_player_id]['colours'][] = 'w';
                $rows[$game->black_player_id]['colours'][] = 'b';
            }
        }
        foreach ($games as $game) {
            if (! isset($rows[$game->white_player_id], $rows[$game->black_player_id])) {
                continue;
            }
            $rows[$game->white_player_id]['buchholz_units'] += $rows[$game->black_player_id]['points_units'];
            $rows[$game->black_player_id]['buchholz_units'] += $rows[$game->white_player_id]['points_units'];
            $rows[$game->white_player_id]['sonneborn_units'] += $rows[$game->black_player_id]['points_units'] * $game->white_points;
            $rows[$game->black_player_id]['sonneborn_units'] += $rows[$game->white_player_id]['points_units'] * $game->black_points;
        }
        $rows = array_values($rows);
        $metricKeys = ['points_units', ...array_map(fn ($key) => match ($key) {
            'buchholz' => 'buchholz_units', 'sonneborn_berger' => 'sonneborn_units', default => 'wins',
        }, $tournament->configuration['tie_breakers'])];
        $metrics = fn ($row) => array_map(fn ($key) => $row[$key], $metricKeys);
        usort($rows, fn ($a, $b) => ($metrics($b) <=> $metrics($a)) ?: ([$a['seed'], $a['id']] <=> [$b['seed'], $b['id']]));
        $groups = [];
        foreach ($rows as $row) {
            $groups[implode(':', $metrics($row))][] = $row['id'];
        }
        $decisions = $applyDecisions ? collect($tournament->tie_decisions ?? [])->keyBy(fn ($decision) => $this->idKey($decision['player_ids']))->all() : [];
        $rank = 1;
        $result = [];
        foreach ($groups as $ids) {
            $key = $this->idKey($ids);
            $decision = $decisions[$key] ?? null;
            $order = $decision !== null && $this->sameIds($decision['player_ids'], $ids) ? $decision['player_ids'] : $ids;
            foreach ($order as $index => $id) {
                $row = $rows[array_search($id, array_column($rows, 'id'), true)];
                $row['rank'] = $decision !== null ? $rank + $index : $rank;
                $row['tied'] = count($ids) > 1 && $decision === null;
                $row['tie_key'] = $key;
                $row['points'] = $row['points_units'] / 100;
                $row['buchholz'] = $row['buchholz_units'] / 100;
                $row['sonneborn_berger'] = $row['sonneborn_units'] / 10000;
                $result[] = $row;
            }
            $rank += count($ids);
        }

        return $result;
    }

    /**
     * Build organizer/public payloads. Public views omit drafts, the student roster, revisions,
     * tie decisions, and audits; standings remain hidden before first publication.
     *
     * @return array<string, mixed>
     */
    public function view(SwissTournament $tournament, bool $organizer): array
    {
        $tournament->refresh();
        $rows = $organizer || $tournament->hasPublishedRounds() ? $this->standings($tournament) : [];
        $players = collect($rows)->keyBy('id');
        $rounds = $tournament->rounds()->when(! $organizer, fn ($query) => $query->whereNotNull('published_at'))->with('pairings')->get();
        $completed = $rounds->where('status', 'completed')->count();

        return [
            'id' => $tournament->id, 'revision' => $organizer ? $tournament->revision : null,
            'status' => $tournament->status, 'configuration' => $tournament->configuration,
            'locked' => $tournament->hasPublishedRounds(), 'completed_rounds' => $completed,
            'finish_reason' => $tournament->finish_reason, 'early_finish' => $tournament->status === 'finalized' && $completed < $tournament->configuration['round_count'],
            'players' => $organizer ? $tournament->players()->get(['id', 'student_id', 'name', 'department', 'seed', 'withdrawn'])->toArray() : [],
            'standings' => array_map(fn ($row) => array_intersect_key($row, array_flip(['id', 'name', 'department', 'seed', 'withdrawn', 'rank', 'tied', 'tie_key', 'points', 'buchholz', 'sonneborn_berger', 'wins'])), $rows),
            'rounds' => $rounds->map(fn ($round) => [
                'id' => $round->id, 'number' => $round->number, 'status' => $round->status,
                'pairings' => $round->pairings->map(fn ($pairing) => [
                    'id' => $pairing->id, 'board' => $pairing->board, 'white_player_id' => $pairing->white_player_id,
                    'black_player_id' => $pairing->black_player_id, 'bye_player_id' => $pairing->bye_player_id,
                    'white_name' => $players[$pairing->white_player_id]['name'] ?? null,
                    'black_name' => $players[$pairing->black_player_id]['name'] ?? null,
                    'bye_name' => $players[$pairing->bye_player_id]['name'] ?? null, 'result' => $pairing->result,
                ])->all(),
            ])->all(),
            'tie_groups' => $organizer ? collect($this->standings($tournament, false))->filter(fn ($row) => $row['tied'])->groupBy('tie_key')->map(fn ($group) => $group->pluck('id')->all())->values()->all() : [],
            'tie_decisions' => $organizer ? ($tournament->tie_decisions ?? []) : [],
            'audits' => $organizer ? $tournament->audits()->limit(100)->get()->map(fn ($audit) => [
                'id' => $audit->id, 'action' => $audit->action, 'actor_name' => $audit->actor_name, 'reason' => $audit->reason,
                'before' => $audit->before, 'after' => $audit->after, 'created_at' => $audit->created_at->toIso8601String(),
            ])->all() : [],
        ];
    }

    /**
     * Serialize a revision-checked mutation and its audit write in one transaction.
     *
     * @param  Closure(SwissTournament): array{before?: array, after?: array}  $operation
     *
     * @throws ValidationException Stale/missing revision or finalized state disallows the operation.
     */
    private function mutate(SwissTournament $tournament, ?int $revision, string $action, Closure $operation, ?string $reason = null, bool $allowFinalized = false): void
    {
        DB::transaction(function () use ($tournament, $revision, $action, $operation, $reason, $allowFinalized): void {
            Event::query()->whereKey($tournament->owner()->event_id)->lockForUpdate()->firstOrFail();
            $locked = SwissTournament::query()->lockForUpdate()->findOrFail($tournament->id);
            $locked->load(['category.event', 'sportEvent.event']);
            $this->require($revision !== null && $revision === $locked->revision, 'revision', 'This tournament changed. Reload it before saving again.');
            $this->require($allowFinalized || $locked->status !== 'finalized', 'tournament', 'Reopen this finalized tournament with a reason before making changes.');
            $changes = $operation($locked);
            $locked->increment('revision');
            $this->audit($locked, $action, $changes['before'] ?? [], $changes['after'] ?? [], $reason);
        });
    }

    private function nextRound(SwissTournament $tournament): int
    {
        $this->require(! $tournament->rounds()->where('status', 'published')->exists(), 'pairings', 'Resolve all results in the current round first.');
        $number = ((int) $tournament->rounds()->whereNotNull('published_at')->max('number')) + 1;
        $this->require($number <= $tournament->configuration['round_count'], 'pairings', 'All configured rounds have been published.');

        return $number;
    }

    private function validatePairs(array $rows, array $pairs): void
    {
        $active = collect($rows)->where('withdrawn', false)->keyBy('id')->all();
        $seen = [];
        $byes = 0;
        foreach ($pairs as $pair) {
            $white = isset($pair['white_player_id']) ? (int) $pair['white_player_id'] : null;
            $black = isset($pair['black_player_id']) ? (int) $pair['black_player_id'] : null;
            $bye = isset($pair['bye_player_id']) ? (int) $pair['bye_player_id'] : null;
            if ($bye !== null) {
                $this->require($white === null && $black === null && isset($active[$bye]) && ! $active[$bye]['had_bye'], 'pairings', 'A bye must have one active player who has not already received a bye.');
                $ids = [$bye];
                $byes++;
            } else {
                $this->require($white !== null && $black !== null && $white !== $black && isset($active[$white], $active[$black]), 'pairings', 'Every game needs two different active players from this category.');
                $this->require(! in_array($black, $active[$white]['opponents'], true), 'pairings', 'Repeat opponents are not allowed.');
                $ids = [$white, $black];
            }
            foreach ($ids as $id) {
                $this->require(! isset($seen[$id]), 'pairings', 'A player cannot appear twice in one round.');
                $seen[$id] = true;
            }
        }
        $this->require($byes === count($active) % 2 && $this->sameIds(array_keys($seen), array_keys($active)), 'pairings', 'Pair every active player exactly once, with one bye only for an odd roster.');
    }

    private function invalidateDraft(SwissTournament $tournament): void
    {
        $tournament->rounds()->whereNull('published_at')->delete();
    }

    private function require(bool $condition, string $field, string $message): void
    {
        if (! $condition) {
            throw ValidationException::withMessages([$field => $message]);
        }
    }

    private function sameIds(array $first, array $second): bool
    {
        $first = array_map('intval', $first);
        $second = array_map('intval', $second);
        sort($first);
        sort($second);

        return $first === $second && count($first) === count(array_unique($first));
    }

    private function idKey(array $ids): string
    {
        sort($ids, SORT_NUMERIC);

        return implode('-', $ids);
    }

    private function audit(SwissTournament $tournament, string $action, array $before, array $after, ?string $reason = null): void
    {
        $actor = app(OrganizationContext::class)->actor();
        SwissAudit::query()->create([
            'swiss_tournament_id' => $tournament->id, 'action' => $action,
            'actor_type' => $actor->getMorphClass(), 'actor_id' => $actor->id, 'actor_name' => $actor->name,
            'reason' => $reason, 'before' => $before, 'after' => $after,
        ]);
    }
}
