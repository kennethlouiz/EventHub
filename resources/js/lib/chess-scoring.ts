export interface ChessBoardSnapshot {
    board: number;
    result: '1-0' | '0.5-0.5' | '0-1' | 'pending';
    method?: string | null;
    home_player?: string | null;
    away_player?: string | null;
    home_color?: 'white' | 'black';
}

export interface ChessBoardSummary {
    home: number;
    away: number;
    homeWins: number;
    awayWins: number;
    draws: number;
    pending: number;
    totalBoards: number;
    boards: ChessBoardSnapshot[];
}

export function isChessSport(sportType?: string | null, scoringProfile?: string | null): boolean {
    if (scoringProfile === 'chess') {
        return true;
    }

    return Boolean(sportType?.toLowerCase().includes('chess'));
}

export function formatChessPoints(points: number, signed = false): string {
    const rounded = Math.round(points * 2) / 2;
    if (Object.is(rounded, -0) || rounded === 0) {
        return '0';
    }

    const sign = rounded < 0 ? '-' : signed ? '+' : '';
    const abs = Math.abs(rounded);
    const whole = Math.floor(abs);
    const hasHalf = Math.abs(abs - whole - 0.5) < 0.01;

    if (!hasHalf) {
        return `${sign}${whole}`;
    }

    return whole > 0 ? `${sign}${whole}½` : `${sign}½`;
}

/**
 * Normalize detailed boards into display totals, preserving incomplete results as pending.
 *
 * This browser summary does not replace SportScoringEngine validation/persistence.
 */
export function extractChessBoardSummary(
    scoreDetails?: Record<string, unknown> | null,
): ChessBoardSummary | null {
    const rawBoards = scoreDetails?.boards;
    if (!Array.isArray(rawBoards) || rawBoards.length === 0) {
        return null;
    }

    let home = 0;
    let away = 0;
    let homeWins = 0;
    let awayWins = 0;
    let draws = 0;
    let pending = 0;
    const boards: ChessBoardSnapshot[] = [];

    rawBoards.forEach((raw, idx) => {
        const entry = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const boardNum = typeof entry.board === 'number' ? entry.board : idx + 1;
        const rawRes = typeof entry.result === 'string' ? entry.result : 'pending';
        let normalized: ChessBoardSnapshot['result'] = 'pending';

        if (rawRes === '1-0') {
            normalized = '1-0';
            home += 1;
            homeWins += 1;
        } else if (rawRes === '0-1') {
            normalized = '0-1';
            away += 1;
            awayWins += 1;
        } else if (rawRes === '0.5-0.5') {
            normalized = '0.5-0.5';
            home += 0.5;
            away += 0.5;
            draws += 1;
        } else {
            pending += 1;
        }

        boards.push({
            board: boardNum,
            result: normalized,
            method: typeof entry.method === 'string' ? entry.method : null,
            home_player: typeof entry.home_player === 'string' ? entry.home_player : null,
            away_player: typeof entry.away_player === 'string' ? entry.away_player : null,
            home_color:
                entry.home_color === 'white' || entry.home_color === 'black'
                    ? entry.home_color
                    : boardNum % 2 === 1
                      ? 'white'
                      : 'black',
        });
    });

    return {
        home,
        away,
        homeWins,
        awayWins,
        draws,
        pending,
        totalBoards: boards.length,
        boards,
    };
}

export function extractChessSidePoints(
    scoreDetails: Record<string, unknown> | null | undefined,
    side: 'home' | 'away',
    treatSingleGameAsChess = false,
): number | null {
    const boardSummary = extractChessBoardSummary(scoreDetails);
    if (boardSummary !== null) {
        return side === 'home' ? boardSummary.home : boardSummary.away;
    }

    if (!treatSingleGameAsChess || !scoreDetails) {
        return null;
    }

    const res = scoreDetails.result;
    if (res === '1-0') {
        return side === 'home' ? 1 : 0;
    }
    if (res === '0-1') {
        return side === 'home' ? 0 : 1;
    }
    if (res === '0.5-0.5') {
        return 0.5;
    }

    return null;
}

export function hasPendingChessBoards(
    scoreDetails: Record<string, unknown> | null | undefined,
    isTeamChess: boolean,
): boolean {
    const boardSummary = extractChessBoardSummary(scoreDetails);
    if (boardSummary !== null) {
        if (isTeamChess && boardSummary.totalBoards < 4) {
            return true;
        }

        return boardSummary.pending > 0;
    }

    if (isTeamChess) {
        return true;
    }

    const res = scoreDetails?.result;
    return res !== '1-0' && res !== '0-1' && res !== '0.5-0.5';
}

export interface MatchScoreDisplayInput {
    result_type?: string | null;
    winner_team_id?: number | null;
    home_team_id?: number | null;
    away_team_id?: number | null;
    home_score?: number | null;
    away_score?: number | null;
    score_details?: Record<string, unknown> | null;
    scoring_profile?: string | null;
    sport_type?: string | null;
}

/**
 * Format byes/forfeits before chess half-points, then ordinary numeric scores.
 *
 * A displayed W for an awarded win must not be interpreted as numeric match points.
 */
export function formatMatchSideScore(
    match: MatchScoreDisplayInput,
    side: 'home' | 'away',
    emptyFallback: string | number = '—',
): string | number {
    const participantId = side === 'home' ? match.home_team_id : match.away_team_id;

    if (match.result_type === 'forfeit' || match.result_type === 'bye') {
        return match.winner_team_id === participantId ? 'W' : '—';
    }

    const chess = isChessSport(match.sport_type, match.scoring_profile);
    const chessPoints = extractChessSidePoints(match.score_details, side, chess);
    if (chessPoints !== null) {
        return formatChessPoints(chessPoints);
    }

    return side === 'home'
        ? (match.home_score ?? emptyFallback)
        : (match.away_score ?? emptyFallback);
}

