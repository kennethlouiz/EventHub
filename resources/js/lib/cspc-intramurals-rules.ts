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
    protestRule: string;
    generalTier: string;
    subPointsRule?: string;
    weighIn?: string;
    materialsOrRepertoire?: string;
}

export interface CulturalRuleDetails {
    title: string;
    category: 'Literary' | 'Musical' | 'Dance' | 'Visual Arts' | 'Special Events';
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

export const GENERAL_POINTS_TIERS: Record<string, { champion: number; firstRunnerUp: number; secondRunnerUp: number; thirdRunnerUp?: number; fourthRunnerUp?: number; participation: number }> = {
    TIER_25: { champion: 25, firstRunnerUp: 20, secondRunnerUp: 15, participation: 5 },
    TIER_20: { champion: 20, firstRunnerUp: 15, secondRunnerUp: 10, participation: 5 },
    TIER_8: { champion: 8, firstRunnerUp: 6, secondRunnerUp: 4, participation: 2 },
    TIER_5: { champion: 5, firstRunnerUp: 4, secondRunnerUp: 3, participation: 1 },
    TIER_PAGEANT: { champion: 8, firstRunnerUp: 7, secondRunnerUp: 6, thirdRunnerUp: 5, fourthRunnerUp: 4, participation: 2 },
};

export const OFFICIAL_SPORTS: Record<string, SportRuleDetails> = {
    Basketball: {
        title: 'Basketball (FIBA & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Single Elimination',
        duration: '4 quarters × 10 minutes',
        scoringRules: 'Running time for quarters 1 to 3 (except timeouts & free throws). Stop time in the 4th quarter on all dead balls.',
        overtime: '1st OT: extra 5 min. 2nd OT: extra 3 min. 3rd OT: sudden death (first team to score wins).',
        timeouts: '30 seconds each.',
        warmUp: '5 minutes warm-up before match; 3 minutes to clear venue.',
        defaultingRule: 'Game succession observed starting from scheduled games. Forfeit if not present.',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_25',
    },
    Volleyball: {
        title: 'Volleyball (FIVB & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Single Elimination',
        scoringRules: 'Best of 3 sets: 1st and 2nd sets to 20 points, 3rd set to 15 points. First team to win 2 sets wins.',
        orderOfPlay: 'Court switch in the 3rd set after a team scores 8 points.',
        warmUp: '5 minutes warm-up before match.',
        defaultingRule: 'Failure to gather six (6) eligible players after the 5-minute warm-up forfeits the game in favor of opponent.',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_25',
    },
    Badminton: {
        title: 'Badminton (BWF & CSPC House Rules)',
        format: 'double_elimination',
        formatLabel: 'Double Elimination',
        orderOfPlay: 'Singles – Doubles – Singles (SDS). 2 singles entries + 1 doubles entry per department.',
        scoringRules: '21-point best-of-3 rally point system. At 20-all, must lead by 2. At 29-all, first to 30 points wins.',
        substitutions: 'No substitution allowed, especially after the drawing of lots.',
        successionRule: 'Players must be in venue at all times. Forfeited if not on court 5 minutes after previous match.',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_20',
    },
    'Table Tennis': {
        title: 'Table Tennis (PATTA & CSPC House Rules)',
        format: 'double_elimination',
        formatLabel: 'Double Elimination',
        orderOfPlay: 'Singles – Doubles – Singles (SDS). Each win merits 1 point.',
        scoringRules: 'First to 11 points wins set. First team to score 2 sets wins match (best of 3).',
        materialsOrRepertoire: 'Players must bring their own racquet/paddle.',
        defaultingRule: 'Forfeited if not in court 5 minutes after previous match.',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_20',
    },
    'Sepak Takraw': {
        title: 'Sepak Takraw (ISTAF 2024 & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Single Elimination',
        orderOfPlay: 'Regu event: 3 to 4 players (3 active + 1 reserve). Fewer than 3 players disqualified.',
        scoringRules: 'Best of 3 sets to 15 points (2-point lead). At 14-all, capped at 17 points. 3rd set court switch at 8 points.',
        substitutions: '2 substitutions permitted per set.',
        successionRule: 'Teams must be in playing courts 15 minutes prior to match start.',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_20',
    },
    'Lawn Tennis': {
        title: 'Lawn Tennis (CSPC House Rules)',
        format: 'double_elimination',
        formatLabel: 'Double Elimination',
        orderOfPlay: 'Singles – Doubles – Singles (SDS).',
        scoringRules: 'Straight Eight (8) games format, No Advantage, No Tie-Break Set. First to score 8 games wins.',
        timeouts: 'Deciding Point Receiver\'s Choice at 40-all: receiver chooses service court; next point wins game.',
        defaultingRule: '15 minutes plus 5 minutes grace period (20 minutes total defaulting time).',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_20',
    },
    Chess: {
        title: 'Chess (FIDE & CSPC House Rules)',
        format: 'round_robin',
        formatLabel: 'Team Round Robin (Boards 1–4)',
        scoringRules: 'Team Round-robin format (every department meets all others). Matches contested across 1–4 individual boards. Win: 1 pt, Draw: 0.5 pt, Loss: 0 pt.',
        duration: 'Standard rules: touch-move, pawn promotion, en passant, castling, 50-move rule, 3-fold repetition.',
        timeouts: 'Clock may be placed at tournament manager\'s discretion if stalling or excessive time occurs.',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_8',
    },
    Taekwondo: {
        title: 'Taekwondo (WT & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Individual Single Elimination',
        duration: 'Best of Three (3) System (competitor winning 2 rounds wins match).',
        scoringRules: 'Body kick: 2 pts; Turning kick to body: 4 pts; Head kick: 3 pts; Turning kick to head: 5 pts. 12-pt gap stops contest. 5 Gam-jeom infractions forfeits round.',
        overtime: 'Tied round superiority: Turning kick pts -> High value tech (Head > Trunk > Punch > Gam-jeom) -> Registered hits -> Referee decision.',
        subPointsRule: '1st: 5 pts, 2nd: 4 pts, 3rd: 3 pts, Participation: 1 pt per weight division. Men and Women calculated separately.',
        weighIn: 'Nov 3, 2025 at CSPC Medical Clinic. Men: 63kg, 68kg, 73kg, 79kg, 85kg, 86+kg. Women: 53kg, 57kg, 62kg, 67kg, 73kg, 74+kg.',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_25',
    },
    Arnis: {
        title: 'Arnis Full Contact (CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Single Elimination',
        duration: 'Two-out-of-three round system. Maximum 2 minutes per round.',
        scoringRules: 'Strike with padded stick using 1 hand to specific body point, confirmed by at least 1 or 2 judges. Max 3 pts per spontaneous strike.',
        overtime: 'Draw resolution: 1. Superiority/aggressiveness; 2. Major advance technique; 3. Artistic delivery.',
        substitutions: 'Max 6 participants distributed evenly among divisions. 1 entry per weight category.',
        subPointsRule: '1st: 5 pts, 2nd: 4 pts, 3rd: 3 pts, Participation: 1 pt per division. Men and Women calculated separately.',
        weighIn: 'Men: 65kg, 72kg, 80kg, 89kg, 99kg, 100+kg. Women: 56kg, 62kg, 69kg, 77kg, 86kg, 87+kg.',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_25',
    },
    Athletics: {
        title: 'Athletics (IAAF / World Athletics & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Track Heats & Field Finals',
        duration: 'Track: 100m, 200m, 400m, 800m, 1500m, 3000m, 4x100m, 4x400m. Field: Shot Put, Discus, Long Jump, Triple Jump.',
        substitutions: 'Max 3 individual events + 2 relays per athlete. Max 2 athletes per individual event. Relays: max 2 substitutions.',
        defaultingRule: 'In 3000m run, overlapped runners are removed until only 6 runners remain.',
        subPointsRule: 'Individual: 1st (5 pts), 2nd (4 pts), 3rd (3 pts), Participation (1 pt). Relay: 1st (10 pts), 2nd (8 pts), 3rd (6 pts), Participation (2 pts).',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_25',
    },
    'Mobile Legends': {
        title: 'E-Games: Mobile Legends: Bang Bang (Moonton & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Single Elimination (Bo3)',
        duration: 'Best of 3 series per match (Finals Bo5 if scheduled)',
        scoringRules: 'Custom 5v5 Tournament Mode (Draft Pick). All standard heroes allowed unless banned by event marshals.',
        substitutions: '5 main players + 2 substitutes (maximum 7 players). 1 student coach, 1 faculty coach.',
        defaultingRule: 'Mobile smartphones only. Tablets, iPads, emulators, and hardware triggers prohibited. 5 min pause per game allowed.',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_20',
    },
    'Call of Duty': {
        title: 'E-Games: Call of Duty: Mobile (Activision & CSPC House Rules)',
        format: 'single_elimination',
        formatLabel: 'Single Elimination (5v5)',
        duration: 'Competitive Search & Destroy / Hardpoint rotation',
        scoringRules: 'Competitive 5v5 multiplayer rules with standard Garena/Activision restricted weapons/perks.',
        substitutions: '5 main players + 2 substitutes (maximum 7 players). 1 student coach, 1 faculty coach.',
        defaultingRule: 'Smartphones only. Emulators, iPads/tablets, and external controllers prohibited.',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_20',
    },
};

export function getSportRules(sportType: string): SportRuleDetails {
    for (const [key, details] of Object.entries(OFFICIAL_SPORTS)) {
        if (sportType.toLowerCase().includes(key.toLowerCase())) {
            return details;
        }
    }

    return {
        title: sportType,
        format: 'single_elimination',
        formatLabel: 'Single Elimination',
        protestRule: 'Written contest submitted to Adjudication Committee within 6 hours of match conclusion with Php 5,000.00 fee.',
        generalTier: 'TIER_20',
    };
}
