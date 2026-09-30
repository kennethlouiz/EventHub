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
    scoreDetails,
    onChange,
}: AthleticsScorerProps) {
    const details = scoreDetails ?? {
        discipline: '',
        mode: 'time',
        unit: 'seconds',
        marks: { home: 0, away: 0 },
    };

    const emit = (next: AthleticsScoreDetails) => {
        const homeWins =
            next.mode === 'time'
                ? next.marks.home < next.marks.away
                : next.marks.home > next.marks.away;
        const tied = next.marks.home === next.marks.away;

        onChange(
            next,
            tied ? 0 : homeWins ? 1 : 0,
            tied ? 0 : homeWins ? 0 : 1,
        );
    };

    return (
        <div className="space-y-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
            <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                    <Label>Discipline</Label>
                    <Select
                        value={details.discipline || undefined}
                        onValueChange={(discipline) => {
                            const mode = ATHLETICS_DISCIPLINES[discipline] ?? 'time';
                            emit({
                                ...details,
                                discipline,
                                mode,
                                unit: mode === 'time' ? 'seconds' : 'meters',
                            });
                        }}
                    >
                        <SelectTrigger>
                            <SelectValue placeholder="Select official event" />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.keys(ATHLETICS_DISCIPLINES).map((discipline) => (
                                <SelectItem key={discipline} value={discipline}>
                                    {discipline}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label>Discipline measurement</Label>
                    <Select
                        value={details.mode}
                        onValueChange={(mode: 'time' | 'distance') =>
                            emit({
                                ...details,
                                mode,
                                unit: mode === 'time' ? 'seconds' : 'meters',
                            })
                        }
                    >
                        <SelectTrigger>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="time">Track time</SelectItem>
                            <SelectItem value="distance">
                                Field distance
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label>Unit</Label>
                    <Input
                        value={details.unit}
                        onChange={(event) =>
                            emit({ ...details, unit: event.target.value })
                        }
                    />
                </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
                {(
                    [
                        ['home', homeName],
                        ['away', awayName],
                    ] as const
                ).map(([side, name]) => (
                    <label key={side} className="space-y-2">
                        <span className="block truncate text-center text-sm font-semibold">
                            {name}
                        </span>
                        <Input
                            type="number"
                            min={0}
                            step="0.01"
                            value={details.marks[side]}
                            onChange={(event) =>
                                emit({
                                    ...details,
                                    marks: {
                                        ...details.marks,
                                        [side]: Number(event.target.value),
                                    },
                                })
                            }
                            className="h-14 text-center text-2xl font-black"
                        />
                    </label>
                ))}
            </div>
        </div>
    );
}
