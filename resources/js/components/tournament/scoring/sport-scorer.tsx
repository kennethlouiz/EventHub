import { Edit3, Minus, Plus, SlidersHorizontal } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { DirectScoreRules } from '@/types';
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
    mode: 'direct' | 'detailed';
    directScorer: ReactNode;
    onModeChange: (mode: 'direct' | 'detailed') => void;
    onChange: (
        homeScore: number,
        awayScore: number,
        scoreDetails?: Record<string, any> | null,
    ) => void;
}

export interface DirectScoreDraft {
    home: string;
    away: string;
    target: number | null;
}

function ScoreInput({
    name,
    value,
    onChange,
}: {
    name: string;
    value: string;
    onChange: (value: string) => void;
}) {
    const id = useId();
    const number = Number(value);

    return (
        <div className="min-w-0 space-y-2">
            <label
                htmlFor={id}
                className="block text-center text-sm font-semibold break-words"
            >
                {name}
            </label>
            <div className="flex items-center gap-1.5">
                <Button
                    type="button"
                    variant="outline"
                    className="size-11 shrink-0 p-0"
                    aria-label={`Decrease ${name} score`}
                    disabled={number <= 0}
                    onClick={() => onChange(String(number - 1))}
                >
                    <Minus className="size-4" />
                </Button>
                <Input
                    id={id}
                    inputMode="numeric"
                    value={value}
                    onChange={(event) => {
                        if (/^\d{0,4}$/.test(event.target.value))
                            onChange(event.target.value);
                    }}
                    className="h-11 min-w-0 px-1 text-center text-lg font-bold tabular-nums"
                />
                <Button
                    type="button"
                    variant="outline"
                    className="size-11 shrink-0 p-0"
                    aria-label={`Increase ${name} score`}
                    disabled={number >= 9999}
                    onClick={() => onChange(String(number + 1))}
                >
                    <Plus className="size-4" />
                </Button>
            </div>
        </div>
    );
}

export function DirectScoreInputs({
    homeName,
    awayName,
    rules,
    draft,
    onChange,
}: {
    homeName: string;
    awayName: string;
    rules: DirectScoreRules;
    draft: DirectScoreDraft;
    onChange: (draft: DirectScoreDraft) => void;
}) {
    const seriesId = useId();

    return (
        <div className="space-y-4 rounded-xl border border-border/60 bg-muted/20 p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                    {draft.target === null
                        ? 'Enter the final points.'
                        : `Final ${rules.unit} · First to ${draft.target}`}
                </p>
                {rules.series && (
                    <div className="flex items-center gap-2">
                        <label htmlFor={seriesId} className="text-sm">
                            Series format
                        </label>
                        <select
                            id={seriesId}
                            className="h-11 rounded-md border border-input bg-background px-2 text-sm"
                            value={draft.target ?? 2}
                            onChange={(event) =>
                                onChange({
                                    ...draft,
                                    target: Number(event.target.value),
                                })
                            }
                        >
                            {[1, 2, 3, 4].map((wins) => (
                                <option key={wins} value={wins}>
                                    Best of {wins * 2 - 1}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <ScoreInput
                    name={homeName}
                    value={draft.home}
                    onChange={(home) => onChange({ ...draft, home })}
                />
                <ScoreInput
                    name={awayName}
                    value={draft.away}
                    onChange={(away) => onChange({ ...draft, away })}
                />
            </div>
        </div>
    );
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
    mode,
    directScorer,
    onModeChange,
    onChange,
}: SportScorerProps) {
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

        return (
            <div className="grid gap-4 rounded-xl border border-border/60 bg-muted/20 p-3 sm:grid-cols-2 sm:p-4">
                <ScoreInput
                    name={homeName}
                    value={String(homeScore)}
                    onChange={(score) =>
                        onChange(Number(score), awayScore, scoreDetails)
                    }
                />
                <ScoreInput
                    name={awayName}
                    value={String(awayScore)}
                    onChange={(score) =>
                        onChange(homeScore, Number(score), scoreDetails)
                    }
                />
            </div>
        );
    };

    return (
        <div className="w-full min-w-0 space-y-4">
            {directScorer && (
                <div
                    className="flex w-full max-w-sm items-center gap-1 rounded-xl border border-border/50 bg-muted/40 p-0.5 text-xs"
                    role="group"
                    aria-label="Scoring mode"
                >
                    <Button
                        type="button"
                        size="sm"
                        variant={mode === 'detailed' ? 'default' : 'ghost'}
                        aria-pressed={mode === 'detailed'}
                        onClick={() => onModeChange('detailed')}
                        className="h-11 flex-1 gap-1 rounded-lg px-2.5 text-xs"
                    >
                        <SlidersHorizontal className="size-3" /> Sport Scorer
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant={mode === 'direct' ? 'default' : 'ghost'}
                        aria-pressed={mode === 'direct'}
                        onClick={() => onModeChange('direct')}
                        className="h-11 flex-1 gap-1 rounded-lg px-2.5 text-xs"
                    >
                        <Edit3 className="size-3" /> Direct Score
                    </Button>
                </div>
            )}

            {mode === 'direct' && directScorer
                ? directScorer
                : renderSportSpecificScorer()}
        </div>
    );
}
