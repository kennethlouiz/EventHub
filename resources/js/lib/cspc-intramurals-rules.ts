/**
 * 2025 CSPC Intramurals (SIKLAB 2025) Official Rules & Mechanics Catalog
 * Strictly based on the official CSPC Intramurals Proposal.
 */

export interface SportRuleDetails {
    title: string;
    format: 'single_elimination' | 'double_elimination' | 'round_robin';
    formatLabel: string;
    orderOfPlay?: string;
    duration?: string;
    scoringRules?: string;
    warmUp?: string;
    overtime?: string;
    timeouts?: string;
    substitutions?: string;
    defaultingRule?: string;
    successionRule?: string;
    generalTier: string;
    subPointsRule?: string;
    weighIn?: string;
    materialsOrRepertoire?: string;
    confirmationRequired?: string;
}

export interface CulturalRuleDetails {
    title: string;
    category:
        | 'Literary'
        | 'Musical'
        | 'Dance'
        | 'Visual Arts'
        | 'Special Events';
    participants: {
        student: number;
        minStudent?: number;
        studentCoach: number;
        facultyCoach: number;
    };
    durationOrTime: string;
    attireOrStaging?: string;
    materialsOrRepertoire?: string;
    prohibitions?: string;
    criteria: Array<{ name: string; weight: number }>;
    deductions: string[];
    generalTier: string;
}

export const GENERAL_POINTS_TIERS: Record<
    string,
    {
        champion: number;
        firstRunnerUp: number;
        secondRunnerUp: number;
        thirdRunnerUp?: number;
        fourthRunnerUp?: number;
        participation: number;
    }
> = {
    TIER_25: {
        champion: 25,
        firstRunnerUp: 20,
        secondRunnerUp: 15,
        participation: 5,
    },
    TIER_20: {
        champion: 20,
        firstRunnerUp: 15,
        secondRunnerUp: 10,
        participation: 5,
    },
    TIER_8: {
        champion: 8,
        firstRunnerUp: 6,
        secondRunnerUp: 4,
        participation: 2,
    },
    TIER_5: {
        champion: 5,
        firstRunnerUp: 4,
        secondRunnerUp: 3,
        participation: 1,
    },
    TIER_PAGEANT: {
        champion: 8,
        firstRunnerUp: 7,
        secondRunnerUp: 6,
        thirdRunnerUp: 5,
        fourthRunnerUp: 4,
        participation: 2,
    },
};

export const OFFICIAL_SPORTS: Record<string, SportRuleDetails> = {
    Basketball: {
        title: 'Basketball (FIBA & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Single Elimination',
        duration: '4 quarters × 10 minutes',
        scoringRules:
            'Running time for quarters 1 to 3 (except timeouts & free throws). Stop time in the 4th quarter on all dead balls.',
        overtime:
            '1st OT: extra 5 min. 2nd OT: extra 3 min. 3rd OT: sudden death (first team to score wins).',
        timeouts: '30 seconds each.',
        warmUp: '5 minutes warm-up before match; 3 minutes to clear venue.',
        defaultingRule:
            'Game succession observed starting from scheduled games. Forfeit if not present.',
        generalTier: 'TIER_25',
    },
    Volleyball: {
        title: 'Volleyball (FIVB & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Single Elimination',
        scoringRules:
            'Best of 3 sets: 1st and 2nd sets to 20 points, 3rd set to 15 points. First team to win 2 sets wins.',
        orderOfPlay:
            'Court switch in the 3rd set after a team scores 8 points.',
        warmUp: '5 minutes warm-up before match.',
        defaultingRule:
            'Failure to gather six (6) eligible players after the 5-minute warm-up forfeits the game in favor of opponent.',
        generalTier: 'TIER_25',
    },
    Badminton: {
        title: 'Badminton (BWF & CSPC House Rules)',
        format: 'double_elimination',
        formatLabel: 'Double Elimination',
        orderOfPlay:
            'The order of play is Singles, Doubles, Singles. Two singles entries and one doubles pair, 4 players per department. The department that wins 2 rubbers wins the match, and the remaining rubber is not played.',
        scoringRules:
            '21-point best-of-3 rally point system. At 20-all, must lead by 2. At 29-all, first to 30 points wins.',
        substitutions:
            'No substitution allowed, especially after the drawing of lots.',
        successionRule:
            'Players must be in venue at all times. Forfeited if not on court 5 minutes after previous match.',
        generalTier: 'TIER_20',
    },
    'Table Tennis': {
        title: 'Table Tennis (PATTA & CSPC House Rules)',
        format: 'double_elimination',
        formatLabel: 'Double Elimination',
        orderOfPlay:
            'The order of play is Singles, Doubles, Singles. Two singles entries and one doubles pair, 4 players per department. The department that wins 2 rubbers wins the match, and the remaining rubber is not played.',
        scoringRules:
            'First to 11 points wins a set, and a side must lead by 2. First to 2 sets wins the rubber.',
        materialsOrRepertoire: 'Players must bring their own racquet/paddle.',
        defaultingRule:
            'Forfeited if not in court 5 minutes after previous match.',
        generalTier: 'TIER_20',
    },
    'Sepak Takraw': {
        title: 'Sepak Takraw (ISTAF 2024 & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Single Elimination',
        orderOfPlay:
            'Regu event: 3 to 4 players (3 active + 1 reserve). Fewer than 3 players disqualified.',
        scoringRules:
            'Best of 3 sets to 15 points (2-point lead). At 14-all, capped at 17 points. 3rd set court switch at 8 points.',
        substitutions: '2 substitutions permitted per set.',
        successionRule:
            'Teams must be in playing courts 15 minutes prior to match start.',
        generalTier: 'TIER_20',
    },
    'Lawn Tennis': {
        title: 'Lawn Tennis (CSPC House Rules)',
        format: 'double_elimination',
        formatLabel: 'Double Elimination',
        orderOfPlay:
            'The order of play is Singles, Doubles, Singles. Two singles entries and one doubles pair, 4 players per department. The department that wins 2 rubbers wins the match, and the remaining rubber is not played.',
        scoringRules:
            'Straight eight games, no advantage and no tie-break. First to 8 games wins the rubber.',
        timeouts:
            "Deciding Point Receiver's Choice at 40-all: receiver chooses service court; next point wins game.",
        defaultingRule:
            '15 minutes plus 5 minutes grace period (20 minutes total defaulting time).',
        generalTier: 'TIER_20',
    },
    Chess: {
        title: 'Chess (FIDE, SCUAA & CSPC House Rules)',
        format: 'round_robin',
        formatLabel: 'Team Round Robin (Boards 1–4)',
        orderOfPlay:
            '4 boards per round (Board 1–4 fixed roster order). Home plays White on Boards 1 & 3 and Black on Boards 2 & 4; Away plays White on Boards 2 & 4 and Black on Boards 1 & 3.',
        scoringRules:
            'Round-robin: every team faces all others across 4 boards per round (Win: 1, Draw: ½, Loss: 0; max 4.0 board pts/round). Standings rank by Match Points (Win ≥ 2½ = 2 MP, 2–2 Tie = 1 MP, Loss ≤ 1½ = 0 MP), then Total Board Points (GP) and Head-to-Head.',
        duration:
            'Standard FIDE highlights: proper piece movement, pawn promotion, castling and en passant capture, check & ways out of check (move, block, capture), checkmate, touch-move rule, and 50-move draw claim rule.',
        timeouts:
            "Clock may be placed at tournament manager's discretion if stalling or excessive time occurs.",
        generalTier: 'TIER_8',
    },
    Taekwondo: {
        title: 'Taekwondo (WT & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Individual Single Elimination',
        duration:
            'Best of Three (3) System (competitor winning 2 rounds wins match).',
        scoringRules:
            'Body kick: 2 pts; Turning kick to body: 4 pts; Head kick: 3 pts; Turning kick to head: 5 pts. 12-pt gap stops contest. 5 Gam-jeom infractions forfeits round.',
        overtime:
            'Tied round superiority: Turning kick pts -> High value tech (Head > Trunk > Punch > Gam-jeom) -> Registered hits -> Referee decision.',
        subPointsRule:
            '1st: 5 pts, 2nd: 4 pts, 3rd: 3 pts, Participation: 1 pt per weight division. Men and Women calculated separately.',
        weighIn:
            'Nov 3, 2025 at CSPC Medical Clinic. Men: 63kg, 68kg, 73kg, 79kg, 85kg, 86+kg. Women: 53kg, 57kg, 62kg, 67kg, 73kg, 74+kg.',
        generalTier: 'TIER_25',
    },
    Arnis: {
        title: 'Arnis Full Contact (CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Single Elimination',
        duration: 'Two-out-of-three round system. Maximum 2 minutes per round.',
        scoringRules:
            'Strike with padded stick using 1 hand to specific body point, confirmed by at least 1 or 2 judges. Max 3 pts per spontaneous strike.',
        overtime:
            'Draw resolution: 1. Superiority/aggressiveness; 2. Major advance technique; 3. Artistic delivery.',
        substitutions:
            'Max 6 participants distributed evenly among divisions. 1 entry per weight category.',
        subPointsRule:
            '1st: 5 pts, 2nd: 4 pts, 3rd: 3 pts, Participation: 1 pt per division. Men and Women calculated separately.',
        weighIn:
            'Men: 65kg, 72kg, 80kg, 89kg, 99kg, 100+kg. Women: 56kg, 62kg, 69kg, 77kg, 86kg, 87+kg.',
        generalTier: 'TIER_25',
    },
    Athletics: {
        title: 'Athletics (IAAF / World Athletics & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Elimination rounds & championship (results per athlete)',
        duration:
            'Track: 100m, 200m, 400m, 800m, 1500m, 3000m, 4x100m, 4x400m. Field: Shot Put, Discus, Javelin, Long Jump, Triple Jump.',
        substitutions:
            'Max 3 individual events + 2 relays per athlete. Max 2 athletes per individual event. Relays: max 2 substitutions.',
        defaultingRule:
            'In 3000m run, overlapped runners are removed until only 6 runners remain.',
        subPointsRule:
            'Individual: 1st (5 pts), 2nd (4 pts), 3rd (3 pts), Participation (1 pt for each athlete who competed). Relay: 1st (10 pts), 2nd (8 pts), 3rd (6 pts), Participation (2 pts). Unplayed events earn no points; ties are settled by a playoff.',
        generalTier: 'TIER_25',
    },
    'Mobile Legends': {
        title: 'E-Games: Mobile Legends: Bang Bang (Moonton & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Phase-based series with losers bracket',
        duration:
            'BO1 qualifiers; BO3 early rounds/quarterfinals; BO5 later rounds/semifinals; BO7 finals.',
        scoringRules:
            'Custom Draft Pick. Playoff BO3 points: 2–0 win = 3, 2–1 win = 2, 1–2 loss = 1, 0–2 loss = 0.',
        substitutions:
            'Five active players plus one reserve; registered players cannot be replaced.',
        defaultingRule: 'A team more than 10 minutes late is disqualified.',
        confirmationRequired:
            'The seven-team playoff grouping text is contradictory and must be configured by the organizer.',
        generalTier: 'TIER_20',
    },
    'Call of Duty': {
        title: 'E-Games: Call of Duty: Mobile (Activision & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Organizer configured',
        confirmationRequired:
            'The approved proposal lists Call of Duty but provides no event-specific format or scoring rules.',
        generalTier: 'TIER_20',
    },
};

const TAEKWONDO_WEIGHTS_MEN = ['63kg', '68kg', '73kg', '79kg', '85kg', '86kg & above'];
const TAEKWONDO_WEIGHTS_WOMEN = ['53kg', '57kg', '62kg', '67kg', '73kg', '74kg & above'];
const ARNIS_WEIGHTS_MEN = ['65kg', '72kg', '80kg', '89kg', '99kg', '100kg & above'];
const ARNIS_WEIGHTS_WOMEN = ['56kg', '62kg', '69kg', '77kg', '86kg', '87kg & above'];
const ATHLETICS_EVENTS = [
    '100m',
    '200m',
    '400m',
    '800m',
    '1500m',
    '3000m',
    '4x100m Relay',
    '4x400m Relay',
    'Shot Put',
    'Discus',
    'Javelin',
    'Long Jump',
    'Triple Jump',
];

export function isCategorizedIndividualSport(sportType: string): boolean {
    const lower = sportType.toLowerCase();

    return (
        lower.includes('arnis') ||
        lower.includes('taekwondo') ||
        lower.includes('athletics')
    );
}

export function categoryNoun(sportType: string): 'weight class' | 'event' {
    return sportType.toLowerCase().includes('athletics') ? 'event' : 'weight class';
}

/**
 * Official order for Arnis and Taekwondo weight classes, and Athletics events.
 */
export function divisionsForSport(sportType: string): string[] {
    const lower = sportType.toLowerCase();
    const women = lower.includes('women');

    if (lower.includes('taekwondo')) {
        if (women) {
            return TAEKWONDO_WEIGHTS_WOMEN;
        }
        if (lower.includes('men')) {
            return TAEKWONDO_WEIGHTS_MEN;
        }

        return [...TAEKWONDO_WEIGHTS_MEN, ...TAEKWONDO_WEIGHTS_WOMEN];
    }

    if (lower.includes('arnis')) {
        if (women) {
            return ARNIS_WEIGHTS_WOMEN;
        }
        if (lower.includes('men')) {
            return ARNIS_WEIGHTS_MEN;
        }

        return [...ARNIS_WEIGHTS_MEN, ...ARNIS_WEIGHTS_WOMEN];
    }

    if (lower.includes('athletics')) {
        return ATHLETICS_EVENTS;
    }

    return [];
}

export function participantCategory(name: string): string | null {
    const match = name.match(/\s*\(([^)]+)\)\s*$/);

    return match?.[1] ?? null;
}

export function getSportRules(sportType: string): SportRuleDetails {
    const lower = sportType.toLowerCase();
    const isSingles = lower.includes('singles');
    const isDoubles = lower.includes('doubles');

    for (const [key, details] of Object.entries(OFFICIAL_SPORTS)) {
        if (lower.includes(key.toLowerCase())) {
            if (isSingles || isDoubles) {
                const subType = isSingles ? 'Singles' : 'Doubles';
                return {
                    ...details,
                    title: `${key} (${subType})`,
                    orderOfPlay: `${subType} tournament bracket (Double Elimination - SDS Format).`,
                };
            }

            return details;
        }
    }

    return {
        title: sportType,
        format: 'single_elimination',
        formatLabel: 'Single Elimination',
        generalTier: 'TIER_20',
    };
}
