export type CombatSide = 'home' | 'away';

export interface CombatRound {
    round: number;
    home: number;
    away: number;
    is_completed?: boolean;
    /** Set when the round was not simply won on points (tie-break or penalty decision). */
    winner?: CombatSide | null;
    decided_by?: string | null;
    penalties?: Partial<Record<CombatSide, Record<string, number>>>;
}

export interface CombatScoreDetails {
    rounds: CombatRound[];
    method: string;
    division?: string;
}

export const ROUNDS_TO_WIN = 2;
export const TAEKWONDO_POINT_GAP = 12;
export const GAM_JEOM_LIMIT = 5;
export const GAM_JEOM_DECISION = 'Gam-jeom (5 infractions)';
export const ARNIS_MAX_POINTS_PER_TAP = 3;
export const HANDA_KEY = 'handa';

const TAEKWONDO_METHODS = [
    'Points (PTF)',
    'Point Gap (PTG)',
    'Knockout (KO)',
    'Referee Stops Contest (RSC)',
    'Disqualification (DSQ)',
    'Withdrawal (WDR)',
];

const ARNIS_METHODS = [
    'Points (PTF)',
    'Referee Stops Contest (RSC)',
    'Disqualification (DSQ)',
    'Withdrawal (WDR)',
];

/** Methods that can end a match before anyone has won two rounds. */
export const EARLY_END_METHODS = [
    'Knockout (KO)',
    'Referee Stops Contest (RSC)',
    'Disqualification (DSQ)',
    'Withdrawal (WDR)',
];

export interface ScoreButton {
    label?: string;
    value: number;
}

export interface PenaltyKind {
    key: string;
    label: string;
}

export function isArnis(sportType?: string | null): boolean {
    return (sportType ?? '').toLowerCase().includes('arnis');
}

export function combatMethods(sportType?: string | null): string[] {
    return isArnis(sportType) ? ARNIS_METHODS : TAEKWONDO_METHODS;
}

export function scoreButtons(sportType?: string | null): ScoreButton[] {
    if (isArnis(sportType)) {
        return [{ value: 1 }, { value: 2 }, { value: 3 }];
    }

    return [
        { label: 'Body kick', value: 2 },
        { label: 'Head kick', value: 3 },
        { label: 'Turning body', value: 4 },
        { label: 'Turning head', value: 5 },
    ];
}

export function penaltyKinds(sportType?: string | null): PenaltyKind[] {
    if (isArnis(sportType)) {
        return [{ key: HANDA_KEY, label: 'HANDA offense' }];
    }

    return [{ key: 'gamjeom', label: 'Gam-jeom' }];
}

/** Total HANDA offenses recorded for one athlete across the match. */
export function handaOffenses(rounds: CombatRound[], side: CombatSide): number {
    return rounds.reduce(
        (sum, round) => sum + penaltyCount(round, side, HANDA_KEY),
        0,
    );
}

/** The first HANDA offense is a Babala (warning); each later one is a Paglabag (foul). */
export function handaStatus(offenses: number): string {
    if (offenses <= 0) {
        return 'No offenses';
    }

    if (offenses === 1) {
        return 'Babala (warning)';
    }

    return `Babala + Paglabag x${offenses - 1}`;
}

export function tiebreakOptions(sportType?: string | null): string[] {
    if (isArnis(sportType)) {
        return [
            'Superiority / aggressiveness',
            'Major advance technique / artistic delivery',
            'Injuries',
            'Referee and judges decision',
        ];
    }

    return [
        'Turning / spinning kick points',
        'Higher-value techniques',
        'More registered hits',
        'Referee and judges decision',
        GAM_JEOM_DECISION,
    ];
}

export function pointsLeader(round: CombatRound): CombatSide | null {
    if ((round.home ?? 0) > (round.away ?? 0)) {
        return 'home';
    }

    if ((round.away ?? 0) > (round.home ?? 0)) {
        return 'away';
    }

    return null;
}

export function roundWinner(round: CombatRound): CombatSide | null {
    if (round.winner === 'home' || round.winner === 'away') {
        return round.winner;
    }

    return pointsLeader(round);
}

export function penaltyCount(
    round: CombatRound,
    side: CombatSide,
    kind: string,
): number {
    return round.penalties?.[side]?.[kind] ?? 0;
}

export function roundsWon(rounds: CombatRound[]): {
    home: number;
    away: number;
} {
    const completed = rounds.filter((round) => round.is_completed);

    return {
        home: completed.filter((round) => roundWinner(round) === 'home').length,
        away: completed.filter((round) => roundWinner(round) === 'away').length,
    };
}

/** The scores stored on the match: rounds won once any round is decided, otherwise total points. */
export function summarize(rounds: CombatRound[]): {
    homeScore: number;
    awayScore: number;
} {
    const won = roundsWon(rounds);

    if (won.home > 0 || won.away > 0) {
        return { homeScore: won.home, awayScore: won.away };
    }

    return {
        homeScore: rounds.reduce((sum, round) => sum + (round.home ?? 0), 0),
        awayScore: rounds.reduce((sum, round) => sum + (round.away ?? 0), 0),
    };
}

export function matchWinner(
    details: CombatScoreDetails | null | undefined,
): CombatSide | null {
    if (!details?.rounds?.length) {
        return null;
    }

    const won = roundsWon(details.rounds);

    if (won.home >= ROUNDS_TO_WIN || won.away >= ROUNDS_TO_WIN) {
        return won.home > won.away ? 'home' : 'away';
    }

    if (EARLY_END_METHODS.includes(details.method)) {
        const { homeScore, awayScore } = summarize(details.rounds);

        if (homeScore !== awayScore) {
            return homeScore > awayScore ? 'home' : 'away';
        }
    }

    return null;
}

export function isMatchDecided(
    details: CombatScoreDetails | null | undefined,
): boolean {
    return matchWinner(details) !== null;
}

/** A completed round that is level on points still needs a winner and the way it was decided. */
export function roundNeedsDecision(round: CombatRound): boolean {
    return (
        pointsLeader(round) === null &&
        (round.winner === undefined ||
            round.winner === null ||
            !round.decided_by)
    );
}

function gamJeomLoser(round: CombatRound): CombatSide | null {
    const home = penaltyCount(round, 'home', 'gamjeom');
    const away = penaltyCount(round, 'away', 'gamjeom');

    if (home >= GAM_JEOM_LIMIT && away < GAM_JEOM_LIMIT) {
        return 'home';
    }

    if (away >= GAM_JEOM_LIMIT && home < GAM_JEOM_LIMIT) {
        return 'away';
    }

    return null;
}

/**
 * Apply an edit to one round and enforce the automatic round rules:
 * Taekwondo ends a round at a 12-point gap or when a side reaches 5 gam-jeom.
 */
export function applyRoundPatch(
    round: CombatRound,
    patch: Partial<CombatRound>,
    sportType?: string | null,
): CombatRound {
    const scoresChanged =
        (patch.home !== undefined && patch.home !== round.home) ||
        (patch.away !== undefined && patch.away !== round.away);

    let next: CombatRound = {
        ...round,
        ...patch,
        home: Math.max(0, patch.home ?? round.home),
        away: Math.max(0, patch.away ?? round.away),
    };

    const decidedByGamJeom = next.decided_by === GAM_JEOM_DECISION;

    if (scoresChanged || (decidedByGamJeom && gamJeomLoser(next) === null)) {
        next = { ...next, winner: null, decided_by: null };
    }

    if (isArnis(sportType) || patch.is_completed !== undefined) {
        return next;
    }

    const loser = gamJeomLoser(next);

    if (loser !== null) {
        return {
            ...next,
            is_completed: true,
            winner: loser === 'home' ? 'away' : 'home',
            decided_by: GAM_JEOM_DECISION,
        };
    }

    if (
        !next.is_completed &&
        Math.abs(next.home - next.away) >= TAEKWONDO_POINT_GAP
    ) {
        return { ...next, is_completed: true };
    }

    return next;
}
