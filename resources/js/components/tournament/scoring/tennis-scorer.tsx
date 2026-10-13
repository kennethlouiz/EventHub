import { Input } from '@/components/ui/input';

export interface TennisScoreDetails {
    games: { home: number; away: number };
    format: 'straight_eight';
}

interface TennisScorerProps {
    homeName: string;
    awayName: string;
    scoreDetails?: TennisScoreDetails | null;
    onChange: (
        details: TennisScoreDetails,
        homeScore: number,
        awayScore: number,
    ) => void;
}

export function TennisScorer({
    homeName,
    awayName,
    scoreDetails,
    onChange,
}: TennisScorerProps) {
    const games = {
        home: Number(scoreDetails?.games?.home ?? 0),
        away: Number(scoreDetails?.games?.away ?? 0),
    };

    const update = (side: 'home' | 'away', value: number) => {
        const next = {
            ...games,
            [side]: Math.min(8, Math.max(0, value)),
        };

        onChange(
            { games: next, format: 'straight_eight' },
            next.home,
            next.away,
        );
    };

    return (
        <div className="space-y-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
            <div>
                <p className="text-sm font-bold">Straight Eight Games</p>
                <p className="text-xs text-muted-foreground">
                    First to eight games wins. No advantage and no tie-break
                    set.
                </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
                {(
                    [
                        ['home', homeName],
                        ['away', awayName],
                    ] as const
                ).map(([side, name]) => (
                    <label key={side} className="space-y-2 text-center">
                        <span className="block truncate text-sm font-semibold">
                            {name}
                        </span>
                        <Input
                            type="number"
                            min={0}
                            max={8}
                            value={games[side]}
                            onChange={(event) =>
                                update(side, Number(event.target.value))
                            }
                            className="h-16 text-center text-3xl font-black"
                        />
                    </label>
                ))}
            </div>
        </div>
    );
}
