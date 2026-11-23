import { EliminationBracket } from '@/components/tournament/elimination-bracket';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { SportMatchResource } from '@/types';

export function DivisionBrackets({
    divisions,
    matches,
    onSelectDivision,
    onScore,
}: {
    divisions: string[];
    matches: SportMatchResource[];
    onSelectDivision?: (division: string) => void;
    onScore?: (match: SportMatchResource) => void;
}) {
    const groups = divisions
        .map((division) => ({
            division,
            matches: matches.filter(
                (match) =>
                    (match.division ??
                        match.score_details?.division ??
                        match.score_details?.discipline) === division,
            ),
        }))
        .filter((group) => group.matches.length > 0);

    if (groups.length === 0) {
        return <EliminationBracket matches={[]} />;
    }

    return (
        <div className="space-y-8">
            {groups.map(({ division, matches: divisionMatches }) => (
                <div
                    key={division}
                    className="space-y-3 rounded-2xl border border-border/60 bg-card/40 p-5 shadow-xs"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant="outline"
                                className="border-primary/20 bg-primary/10 text-sm font-bold text-primary"
                            >
                                {division}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                                {
                                    divisionMatches.filter(
                                        (match) => match.status === 'completed',
                                    ).length
                                }
                                /{divisionMatches.length} matches completed
                            </span>
                        </div>
                        {onSelectDivision && (
                            <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs"
                                onClick={() => onSelectDivision(division)}
                            >
                                Focus division &rarr;
                            </Button>
                        )}
                    </div>
                    <EliminationBracket
                        matches={divisionMatches}
                        onScore={onScore}
                    />
                </div>
            ))}
        </div>
    );
}
