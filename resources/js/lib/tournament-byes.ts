import type { SportMatchResource } from '@/types';

export type ByeSide = 'home' | 'away';

type ByeMatch = Pick<
    SportMatchResource,
    | 'id'
    | 'status'
    | 'result_type'
    | 'home_team_id'
    | 'away_team_id'
    | 'winner_to_match_id'
    | 'winner_to_slot'
    | 'loser_to_match_id'
    | 'loser_to_slot'
    | 'loser_slot_vacated'
>;

function hasNoAdvancingParticipant(match: ByeMatch): boolean {
    return (
        match.status === 'cancelled' &&
        (match.result_type === 'forfeit' || match.result_type === 'bye')
    );
}

export interface ByeResolver {
    /** The match has an empty slot that can never receive a participant. */
    isBye: (match: ByeMatch) => boolean;
    /** This specific empty slot is a BYE rather than a pending TBD. */
    slotIsBye: (match: ByeMatch, side: ByeSide) => boolean;
    /** Team name, `BYE` or `TBD` for one side of a match. */
    participantLabel: (
        match: ByeMatch & {
            home_team?: { name: string } | null;
            away_team?: { name: string } | null;
        },
        side: ByeSide,
    ) => string;
}

/**
 * Mirrors App\Support\SportByeResolver: a slot is a BYE when its match is a completed BYE match, or when
 * every match feeding it can no longer produce a participant, including after a withdrawal.
 */
export function createByeResolver(matches: ByeMatch[]): ByeResolver {
    const byId = new Map(matches.map((match) => [match.id, match]));
    const inbound = new Map<string, Array<[ByeMatch, 'winner' | 'loser']>>();

    const addInbound = (
        targetId: number | null,
        slot: ByeSide | null,
        source: ByeMatch,
        role: 'winner' | 'loser',
    ) => {
        if (targetId === null || slot === null) {
            return;
        }

        const key = `${targetId}:${slot}`;
        inbound.set(key, [...(inbound.get(key) ?? []), [source, role]]);
    };

    matches.forEach((match) => {
        if (match.status === 'cancelled' && !hasNoAdvancingParticipant(match)) {
            return;
        }

        addInbound(
            match.winner_to_match_id,
            match.winner_to_slot,
            match,
            'winner',
        );
        addInbound(
            match.loser_to_match_id,
            match.loser_to_slot,
            match,
            'loser',
        );
    });

    const memo = new Map<string, boolean>();
    const visiting = new Set<string>();

    const slotIsBye = (match: ByeMatch, side: ByeSide): boolean => {
        const key = `${match.id}:${side}`;
        const cached = memo.get(key);

        if (cached !== undefined) {
            return cached;
        }

        if (visiting.has(key)) {
            return false;
        }

        const participantId =
            side === 'home' ? match.home_team_id : match.away_team_id;

        if (participantId !== null) {
            memo.set(key, false);

            return false;
        }

        if (match.status === 'completed' && match.result_type === 'bye') {
            memo.set(key, true);

            return true;
        }

        const sources = inbound.get(key) ?? [];

        if (sources.length === 0) {
            memo.set(key, false);

            return false;
        }

        visiting.add(key);

        const result = sources.every(([source, role]) => {
            const current = byId.get(source.id) ?? source;
            if (
                hasNoAdvancingParticipant(current) ||
                (role === 'loser' && current.loser_slot_vacated)
            ) {
                return true;
            }

            const homeBye = slotIsBye(current, 'home');
            const awayBye = slotIsBye(current, 'away');

            return role === 'winner' ? homeBye && awayBye : homeBye || awayBye;
        });

        visiting.delete(key);
        memo.set(key, result);

        return result;
    };

    return {
        slotIsBye,
        isBye: (match) => slotIsBye(match, 'home') || slotIsBye(match, 'away'),
        participantLabel: (match, side) => {
            const team = side === 'home' ? match.home_team : match.away_team;

            if (team?.name) {
                return team.name;
            }

            return slotIsBye(match, side) ? 'BYE' : 'TBD';
        },
    };
}
