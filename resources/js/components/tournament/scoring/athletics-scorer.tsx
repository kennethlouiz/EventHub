import { Gauge, Timer } from 'lucide-react';
import React from 'react';

import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export const ATHLETICS_DISCIPLINES: Record<string, 'time' | 'distance'> = {
    '100m': 'time',
    '200m': 'time',
    '400m': 'time',
    '800m': 'time',
    '1500m': 'time',
    '3000m': 'time',
    '4x100m Relay': 'time',
    '4x400m Relay': 'time',
    'Shot Put': 'distance',
    Discus: 'distance',
    Javelin: 'distance',
    'Long Jump': 'distance',
    'Triple Jump': 'distance',
};

export interface AthleticsScoreDetails {
    discipline: string;
    mode: 'time' | 'distance';
    unit: string;
    marks: { home: number; away: number };
}

interface AthleticsScorerProps {
    homeName: string;
    awayName: string;
    division?: string | null;
    scoreDetails?: AthleticsScoreDetails | null;
    onChange: (
        details: AthleticsScoreDetails,
        homeScore: number,
        awayScore: number,
    ) => void;
}

export function AthleticsScorer({
    homeName,
    awayName,
    division,
    scoreDetails,
    onChange,
}: AthleticsScorerProps) {
    const discipline =
        division ||
        scoreDetails?.discipline ||
        (scoreDetails as any)?.division ||
        '';

    const isFixedDiscipline = Boolean(discipline);

    const mode =
        (discipline && ATHLETICS_DISCIPLINES[discipline]) ||
        (scoreDetails?.mode === 'distance' ? 'distance' : 'time');

    const unit =
        scoreDetails?.unit ||
        (mode === 'distance' ? 'meters' : 'seconds');

    const marks = {
        home: Number(scoreDetails?.marks?.home ?? 0),
        away: Number(scoreDetails?.marks?.away ?? 0),
    };

    const details: AthleticsScoreDetails = {
        discipline,
        mode,
        unit,
        marks,
    };

    const emit = (next: AthleticsScoreDetails) => {
        const homeMark = Number(next.marks?.home ?? 0);
        const awayMark = Number(next.marks?.away ?? 0);

        let homeScore = 0;
        let awayScore = 0;

        if (homeMark > 0 && awayMark > 0) {
            if (next.mode === 'time') {
                if (homeMark < awayMark) {
                    homeScore = 1;
                } else if (awayMark < homeMark) {
                    awayScore = 1;
                }
            } else {
                if (homeMark > awayMark) {
                    homeScore = 1;
                } else if (awayMark > homeMark) {
                    awayScore = 1;
                }
            }
        }

        onChange(next, homeScore, awayScore);
    };

    return (
        <div className="space-y-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
            {isFixedDiscipline ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/40 p-3.5">
                    <div className="flex items-center gap-3">
                        <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            {mode === 'time' ? (
                                <Timer className="size-5" />
                            ) : (
                                <Gauge className="size-5" />
                            )}
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    Official Event
                                </span>
                                <Badge
                                    variant="outline"
                                    className="border-primary/40 bg-primary/10 text-xs font-bold text-primary"
                                >
                                    {discipline}
                                </Badge>
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                {mode === 'time'
                                    ? 'Track Event · Fixed to Track Time (fastest time wins)'
                                    : 'Field Event · Fixed to Field Distance (farthest mark wins)'}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/80 px-3 py-1.5 text-xs font-mono">
                        <span className="text-muted-foreground">Unit:</span>
                        <strong className="text-foreground">{unit}</strong>
                    </div>
                </div>
            ) : (
                <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                        <Label>Select Event</Label>
                        <Select
                            value={details.discipline || undefined}
                            onValueChange={(newDiscipline) => {
                                const newMode =
                                    ATHLETICS_DISCIPLINES[newDiscipline] ??
                                    'time';
                                emit({
                                    ...details,
                                    discipline: newDiscipline,
                                    mode: newMode,
                                    unit:
                                        newMode === 'time'
                                            ? 'seconds'
                                            : 'meters',
                                });
                            }}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Select official event" />
                            </SelectTrigger>
                            <SelectContent>
                                {Object.keys(ATHLETICS_DISCIPLINES).map(
                                    (disc) => (
                                        <SelectItem key={disc} value={disc}>
                                            {disc}
                                        </SelectItem>
                                    ),
                                )}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label>Measurement</Label>
                        <Input
                            value={
                                mode === 'time'
                                    ? 'Track time'
                                    : 'Field distance'
                            }
                            disabled
                            className="bg-muted/50"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>Unit</Label>
                        <Input value={unit} disabled className="bg-muted/50" />
                    </div>
                </div>
            )}

            <div className="grid grid-cols-2 gap-4 pt-1">
                {(
                    [
                        ['home', homeName],
                        ['away', awayName],
                    ] as const
                ).map(([side, name]) => {
                    const mark = details.marks?.[side] ?? 0;
                    const otherSide = side === 'home' ? 'away' : 'home';
                    const otherMark = details.marks?.[otherSide] ?? 0;

                    const hasBothMarks = mark > 0 && otherMark > 0;
                    const isLeading =
                        hasBothMarks &&
                        (mode === 'time' ? mark < otherMark : mark > otherMark);
                    const isTied = hasBothMarks && mark === otherMark;

                    return (
                        <div
                            key={side}
                            className={`relative flex flex-col space-y-2.5 rounded-2xl border p-4 transition-all ${
                                isLeading
                                    ? 'border-emerald-500/50 bg-emerald-500/5 shadow-xs ring-1 ring-emerald-500/20'
                                    : 'border-border/60 bg-card/60'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-1.5">
                                <span
                                    className="block truncate text-sm font-semibold text-foreground"
                                    title={name}
                                >
                                    {name}
                                </span>
                                {isLeading && (
                                    <Badge className="shrink-0 bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                        Leader
                                    </Badge>
                                )}
                                {isTied && (
                                    <Badge
                                        variant="secondary"
                                        className="shrink-0 text-[10px]"
                                    >
                                        Tied
                                    </Badge>
                                )}
                            </div>

                            <div className="relative">
                                <Input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    placeholder="0.00"
                                    value={mark > 0 ? mark : ''}
                                    onChange={(event) => {
                                        const raw = event.target.value;
                                        const val =
                                            raw === '' ? 0 : Number(raw);
                                        emit({
                                            ...details,
                                            marks: {
                                                home:
                                                    side === 'home'
                                                        ? val
                                                        : (details.marks
                                                              ?.home ?? 0),
                                                away:
                                                    side === 'away'
                                                        ? val
                                                        : (details.marks
                                                              ?.away ?? 0),
                                            },
                                        });
                                    }}
                                    className="h-14 pr-12 text-center text-2xl font-black tabular-nums"
                                />
                                <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center font-mono text-xs text-muted-foreground select-none">
                                    {unit === 'seconds' ? 'sec' : 'm'}
                                </span>
                            </div>

                            <p className="text-center text-[11px] text-muted-foreground">
                                Official mark in {unit}
                            </p>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
