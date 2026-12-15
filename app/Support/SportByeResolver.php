<?php

namespace App\Support;

use App\Models\SportMatch;
use Illuminate\Support\Collection;

/**
 * Finds bracket slots that can never receive a participant, so they can be shown and handled as a BYE.
 *
 * A slot is a BYE when its match is a completed BYE match, or when every match feeding it can no longer
 * produce a participant for that slot, including after a withdrawal.
 */
class SportByeResolver
{
    /**
     * @param  Collection<int, SportMatch>  $matches  Every match of one sport event.
     *                                                Missing participant IDs alone are not byes: recursively inspect every inbound
     *                                                feed. Memoization avoids repeated traversal; a detected cycle is treated as
     *                                                unresolved rather than declaring a slot vacant. No models are changed.
     * @return array<int, array{home: bool, away: bool}> Only matches with at least one BYE slot, keyed by match id.
     */
    public function byeSlots(Collection $matches): array
    {
        $matches = $matches->filter(fn (SportMatch $match): bool => $match->status !== SportMatch::STATUS_CANCELLED || $match->hasNoAdvancingParticipant());
        $byId = $matches->keyBy('id');
        $inbound = [];

        foreach ($matches as $source) {
            if ($source->winner_to_match_id !== null && $source->winner_to_slot !== null) {
                $inbound[$source->winner_to_match_id][$source->winner_to_slot][] = [$source, 'winner'];
            }

            if ($source->loser_to_match_id !== null && $source->loser_to_slot !== null) {
                $inbound[$source->loser_to_match_id][$source->loser_to_slot][] = [$source, 'loser'];
            }
        }

        $memo = [];
        $visiting = [];

        $slotIsBye = function (SportMatch $match, string $side) use (&$slotIsBye, &$memo, &$visiting, $byId, $inbound): bool {
            $key = $match->id.':'.$side;

            if (isset($memo[$key])) {
                return $memo[$key];
            }

            if (isset($visiting[$key])) {
                return false;
            }

            $participantId = $side === 'home' ? $match->home_team_id : $match->away_team_id;

            if ($participantId !== null) {
                return $memo[$key] = false;
            }

            if ($match->status === SportMatch::STATUS_COMPLETED && $match->result_type === SportMatch::RESULT_BYE) {
                return $memo[$key] = true;
            }

            $sources = $inbound[$match->id][$side] ?? [];

            if ($sources === []) {
                return $memo[$key] = false;
            }

            $visiting[$key] = true;
            $result = true;

            foreach ($sources as [$source, $role]) {
                $source = $byId->get($source->id);
                if ($source->hasNoAdvancingParticipant() || ($role === 'loser' && $source->loserSlotVacated())) {
                    continue;
                }

                $homeBye = $slotIsBye($source, 'home');
                $awayBye = $slotIsBye($source, 'away');
                $void = $role === 'winner' ? ($homeBye && $awayBye) : ($homeBye || $awayBye);

                if (! $void) {
                    $result = false;
                    break;
                }
            }

            unset($visiting[$key]);

            return $memo[$key] = $result;
        };

        $slots = [];

        foreach ($matches as $match) {
            $home = $slotIsBye($match, 'home');
            $away = $slotIsBye($match, 'away');

            if ($home || $away) {
                $slots[$match->id] = ['home' => $home, 'away' => $away];
            }
        }

        return $slots;
    }
}
