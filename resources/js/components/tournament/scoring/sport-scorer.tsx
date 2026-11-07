import { Edit3, SlidersHorizontal, Sparkles } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AthleticsScorer } from './athletics-scorer';
import { BadmintonTableTennisScorer } from './badminton-table-tennis-scorer';
import { BasketballScorer } from './basketball-scorer';
import { ChessScorer, type ChessBoardPlayerOption } from './chess-scorer';
import { CombatScorer } from './combat-scorer';
import { EsportsScorer } from './esports-scorer';
import { TennisScorer } from './tennis-scorer';
import { VolleyballScorer } from './volleyball-scorer';

interface SportScorerProps {
    homeName: string;
    awayName: string;
    sportType?: string | null;
    scoringProfile?: string | null;
    isTeamEvent?: boolean;
    homePlayers?: ChessBoardPlayerOption[];
    awayPlayers?: ChessBoardPlayerOption[];
    division?: string | null;
    scoreDetails?: Record<string, any> | null;
    homeScore: number;
    awayScore: number;
    onChange: (
        homeScore: number,
        awayScore: number,
        scoreDetails?: Record<string, any> | null,
    ) => void;
}

export function SportScorer({
    homeName,
    awayName,
    sportType,
    scoringProfile,
    isTeamEvent = true,
    homePlayers,
    awayPlayers,
    division,
    scoreDetails,
    homeScore,
    awayScore,
    onChange,
}: SportScorerProps) {
    const [mode, setMode] = useState<'sport' | 'manual'>('sport');

    const profile = scoringProfile || resolveProfileFallback(sportType);

    function resolveProfileFallback(type?: string | null): string {
        if (!type) return 'simple';
        const lower = type.toLowerCase();
        if (lower.includes('volleyball')) return 'volleyball';
        if (lower.includes('basketball')) return 'basketball';
        if (
            (lower.includes('badminton') ||
                lower.includes('table tennis') ||
                lower.includes('lawn tennis')) &&
            !lower.includes('singles') &&
            !lower.includes('doubles')
        ) {
            return 'team_tie';
        }
        if (
            lower.includes('badminton') ||
            lower.includes('table tennis') ||
            lower.includes('sepak takraw')
        ) {
            return 'racket';
        }
        if (lower.includes('chess')) return 'chess';
        if (lower.includes('lawn tennis')) return 'tennis';
        if (lower.includes('athletics')) return 'metrics';
        if (lower.includes('taekwondo') || lower.includes('arnis'))
            return 'combat';
        if (
            lower.includes('mobile legends') ||
            lower.includes('valorant') ||
            lower.includes('call of duty') ||
            lower.includes('honor of kings') ||
            lower.includes('mlbb') ||
            lower.includes('codm') ||
            lower.includes('e-game') ||
            lower.includes('esport')
        ) {
            return 'esports';
        }
        return 'simple';
    }

    const renderSportSpecificScorer = () => {
        const lower = (sportType ?? '').toLowerCase();

        if (profile === 'set_based' && lower.includes('volleyball')) {
            return (
                <VolleyballScorer
                    homeName={homeName}
                    awayName={awayName}
                    scoreDetails={scoreDetails as any}
                    onChange={(details, homeWon, awayWon) => {
                        onChange(homeWon, awayWon, details);
                    }}
                />
            );
        }

        if (
            profile === 'team_tie' ||
            profile === 'set_based' ||
            profile === 'racket'
        ) {
            return (
                <BadmintonTableTennisScorer
                    homeName={homeName}
                    awayName={awayName}
                    sportType={sportType}
                    scoreDetails={scoreDetails as any}
                    onChange={(details, homeWon, awayWon) => {
                        onChange(homeWon, awayWon, details);
                    }}
                />
            );
        }

        if (profile === 'period_based' || profile === 'basketball') {
            return (
                <BasketballScorer
                    homeName={homeName}
                    awayName={awayName}
                    scoreDetails={scoreDetails as any}
                    onChange={(details, homeTotal, awayTotal) => {
                        onChange(homeTotal, awayTotal, details);
                    }}
                />
            );
        }

        if (profile === 'chess') {
            return (
                <ChessScorer
                    homeName={homeName}
                    awayName={awayName}
                    isTeamEvent={isTeamEvent}
                    homePlayers={homePlayers}
                    awayPlayers={awayPlayers}
                    scoreDetails={scoreDetails as any}
                    onChange={(details, hScore, aScore) => {
                        onChange(hScore, aScore, details);
                    }}
                />
            );
        }

        if (profile === 'esports') {
            return (
                <EsportsScorer
                    homeName={homeName}
                    awayName={awayName}
                    sportType={sportType}
                    scoreDetails={scoreDetails as any}
                    onChange={(details, homeMaps, awayMaps) => {
                        onChange(homeMaps, awayMaps, details);
                    }}
                />
            );
        }

        if (profile === 'tennis') {
            return (
                <TennisScorer
                    homeName={homeName}
                    awayName={awayName}
                    scoreDetails={scoreDetails as any}
                    onChange={(details, homeGames, awayGames) => {
                        onChange(homeGames, awayGames, details);
                    }}
                />
            );
        }

        if (profile === 'metrics') {
            return (
                <AthleticsScorer
                    homeName={homeName}
                    awayName={awayName}
                    division={division}
                    scoreDetails={scoreDetails as any}
                    onChange={(details, homeResult, awayResult) => {
                        onChange(homeResult, awayResult, details);
                    }}
                />
            );
        }

        if (profile === 'combat') {
            return (
                <CombatScorer
                    homeName={homeName}
                    awayName={awayName}
                    sportType={sportType}
                    division={division}
                    scoreDetails={scoreDetails as any}
                    onChange={(details, hScore, aScore) => {
                        onChange(hScore, aScore, details);
                    }}
                />
            );
        }

        // Simple fallback
        return renderManualInputs();
    };

    const renderManualInputs = () => (
        <div className="grid grid-cols-2 gap-6 rounded-2xl border border-border/60 bg-muted/20 p-4">
            <div className="space-y-2 text-center min-w-0">
                <label className="block truncate text-sm font-semibold" title={homeName}>
                    {homeName}
                </label>
                <Input
                    type="number"
                    min={0}
                    value={homeScore}
                    onChange={(e) =>
                        onChange(
                            Number(e.target.value),
                            awayScore,
                            scoreDetails,
                        )
                    }
                    className="h-16 rounded-xl text-center text-3xl font-black"
                />
            </div>
            <div className="space-y-2 text-center min-w-0">
                <label className="block truncate text-sm font-semibold" title={awayName}>
                    {awayName}
                </label>
                <Input
                    type="number"
                    min={0}
                    value={awayScore}
                    onChange={(e) =>
                        onChange(
                            homeScore,
                            Number(e.target.value),
                            scoreDetails,
                        )
                    }
                    className="h-16 rounded-xl text-center text-3xl font-black"
                />
            </div>
        </div>
    );

    return (
        <div className="w-full min-w-0 space-y-4">
            {/* Mode Switcher */}
            <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <Sparkles className="size-3.5 text-primary" />
                    Sport Scoring Mode:{' '}
                    <strong className="text-foreground">
                        {sportType ?? 'Standard'}
                    </strong>
                </span>

                {!(profile === 'chess' && isTeamEvent) && (
                    <div className="flex items-center gap-1 rounded-xl border border-border/50 bg-muted/40 p-0.5 text-xs">
                        <Button
                            type="button"
                            size="sm"
                            variant={mode === 'sport' ? 'default' : 'ghost'}
                            onClick={() => setMode('sport')}
                            className="h-7 gap-1 rounded-lg px-2.5 text-xs"
                        >
                            <SlidersHorizontal className="size-3" /> Sport Scorer
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={mode === 'manual' ? 'default' : 'ghost'}
                            onClick={() => setMode('manual')}
                            className="h-7 gap-1 rounded-lg px-2.5 text-xs"
                        >
                            <Edit3 className="size-3" /> Direct Score
                        </Button>
                    </div>
                )}
            </div>

            {mode === 'sport'
                ? renderSportSpecificScorer()
                : renderManualInputs()}
        </div>
    );
}
