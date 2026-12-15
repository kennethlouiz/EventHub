<?php

namespace App\Support;

use Illuminate\Validation\ValidationException;

/**
 * Produce application-specific Swiss drafts without repeat opponents or repeated byes.
 *
 * Round one pairs seeded halves with alternating colours. Later rounds use bounded
 * backtracking, preferring nearby scores and lower colour penalties. Colour balance
 * is a preference, not an absolute legality constraint or a claim of FIDE compliance.
 */
class SwissPairingGenerator
{
    private int $states = 0;

    public function __construct(private readonly int $searchLimit = 100000) {}

    /**
     * Exclude withdrawn players and try eligible low-score bye candidates when odd.
     * The search returns the first legal complete draft under its candidate ordering;
     * it does not persist anything or prove global optimality.
     *
     * @param  list<array{id: int, withdrawn: bool, points_units: int, seed: int, had_bye: bool, opponents: list<int>, colours: list<string>, ...}>  $players
     * @return list<array{white_player_id: ?int, black_player_id: ?int, bye_player_id: ?int}>
     *
     * @throws ValidationException Too few active players, exhausted search budget, or no legal draft.
     */
    public function generate(array $players, int $round): array
    {
        $this->states = 0;
        $players = array_values(array_filter($players, fn ($player) => ! $player['withdrawn']));
        usort($players, fn ($a, $b) => [$b['points_units'], $a['seed'], $a['id']] <=> [$a['points_units'], $b['seed'], $b['id']]);
        if (count($players) < 2) {
            throw ValidationException::withMessages(['pairings' => 'At least two active players are required.']);
        }
        $byes = [null];
        if (count($players) % 2 !== 0) {
            $byes = array_values(array_filter($players, fn ($player) => ! $player['had_bye']));
            usort($byes, fn ($a, $b) => [$a['points_units'], $b['seed']] <=> [$b['points_units'], $a['seed']]);
        }
        foreach ($byes as $bye) {
            $remaining = array_values(array_filter($players, fn ($player) => $player['id'] !== ($bye['id'] ?? null)));
            if ($round === 1) {
                usort($remaining, fn ($a, $b) => [$a['seed'], $a['id']] <=> [$b['seed'], $b['id']]);
                $half = intdiv(count($remaining), 2);
                $pairs = [];
                for ($i = 0; $i < $half; $i++) {
                    $pairs[] = $i % 2 === 0 ? $this->pair($remaining[$i], $remaining[$i + $half]) : $this->pair($remaining[$i + $half], $remaining[$i]);
                }
            } else {
                $pairs = $this->search($remaining);
            }
            if ($pairs !== null) {
                if ($bye !== null) {
                    $pairs[] = ['white_player_id' => null, 'black_player_id' => null, 'bye_player_id' => $bye['id']];
                }

                return $pairs;
            }
        }
        throw ValidationException::withMessages(['pairings' => 'No legal pairing was found. Review the players or enter a valid manual pairing draft; repeat opponents and repeated byes are not allowed.']);
    }

    private function search(array $players): ?array
    {
        if (++$this->states > $this->searchLimit) {
            throw ValidationException::withMessages(['pairings' => 'The pairing search limit was reached. Existing rounds are unchanged. Enter a valid manual pairing draft.']);
        }
        if ($players === []) {
            return [];
        }
        $first = array_shift($players);
        $candidates = array_values(array_filter($players, fn ($player) => ! in_array($player['id'], $first['opponents'], true)));
        usort($candidates, function ($a, $b) use ($first): int {
            return [abs($first['points_units'] - $a['points_units']), $this->colourCost($first, $a), $a['seed'], $a['id']]
                <=> [abs($first['points_units'] - $b['points_units']), $this->colourCost($first, $b), $b['seed'], $b['id']];
        });
        foreach ($candidates as $second) {
            $rest = array_values(array_filter($players, fn ($player) => $player['id'] !== $second['id']));
            $tail = $this->search($rest);
            if ($tail !== null) {
                $pair = $this->cost($first, 'w', $second, 'b') <= $this->cost($first, 'b', $second, 'w')
                    ? $this->pair($first, $second) : $this->pair($second, $first);

                return [$pair, ...$tail];
            }
        }

        return null;
    }

    private function colourCost(array $first, array $second): array
    {
        return min($this->cost($first, 'w', $second, 'b'), $this->cost($first, 'b', $second, 'w'));
    }

    private function cost(array $first, string $firstColour, array $second, string $secondColour): array
    {
        $a = $this->playerCost($first['colours'], $firstColour);
        $b = $this->playerCost($second['colours'], $secondColour);

        return [$a[0] + $b[0], $a[1] + $b[1], $a[2] + $b[2]];
    }

    /**
     * @param  list<string>  $colours  Recorded played-game colours, excluding forfeits/byes.
     * @return array{int, int, int} Three-in-a-row penalty, resulting imbalance, repeated-last-colour penalty.
     */
    private function playerCost(array $colours, string $colour): array
    {
        $counts = array_count_values($colours);
        $last = $colours === [] ? null : $colours[array_key_last($colours)];

        return [
            count($colours) >= 2 && array_slice($colours, -2) === [$colour, $colour] ? 1 : 0,
            abs(($counts['w'] ?? 0) - ($counts['b'] ?? 0) + ($colour === 'w' ? 1 : -1)),
            $last === $colour ? 1 : 0,
        ];
    }

    private function pair(array $white, array $black): array
    {
        return ['white_player_id' => $white['id'], 'black_player_id' => $black['id'], 'bye_player_id' => null];
    }
}
