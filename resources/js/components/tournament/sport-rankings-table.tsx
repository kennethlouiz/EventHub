import { ListOrdered } from 'lucide-react';
import { useState } from 'react';

import { CompetitionTeamAvatar } from '@/components/competition/competition-team-avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

interface SportRankingRow {
    id: number;
    participant: string;
    department: string | null;
    logo_url: string | null;
    place: number | null;
    place_end: number | null;
    metric: number | null;
    note: string | null;
}

interface SportRankingSection {
    key: string;
    label: string;
    status: 'empty' | 'provisional' | 'final';
    metric_label: string | null;
    rows: SportRankingRow[];
}

export interface SportRankings {
    sections: SportRankingSection[];
}

const podiumStyles: Record<number, string> = {
    1: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    2: 'border-slate-400/40 bg-slate-400/10 text-slate-700 dark:text-slate-200',
    3: 'border-orange-700/30 bg-orange-600/10 text-orange-800 dark:text-orange-300',
};

function Place({ place, place_end: end }: SportRankingRow) {
    if (place === null) {
        return (
            <span className="text-muted-foreground" aria-label="Place pending">
                —
            </span>
        );
    }

    const shared = end !== null && end > place;

    return (
        <Badge
            variant="outline"
            className={cn(
                'min-w-8 justify-center tabular-nums',
                !shared && podiumStyles[place],
            )}
        >
            {shared ? `${place}–${end}` : place}
        </Badge>
    );
}

export function SportRankingsTable({
    sportName,
    rankings,
}: {
    sportName: string;
    rankings: SportRankings;
}) {
    const [division, setDivision] = useState('overall');
    const section =
        rankings.sections.find((item) => item.key === division) ??
        rankings.sections[0];
    const hasNotes = section.rows.some((row) => row.note !== null);

    return (
        <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1.5">
                    <CardTitle>{sportName} Rankings</CardTitle>
                    {section.status !== 'empty' && (
                        <div
                            aria-live="polite"
                            className="flex flex-wrap items-center gap-2"
                        >
                            <Badge
                                variant={
                                    section.status === 'final'
                                        ? 'secondary'
                                        : 'outline'
                                }
                            >
                                {section.status === 'final'
                                    ? 'Final'
                                    : 'Provisional'}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                                {section.label}
                            </span>
                        </div>
                    )}
                </div>
                {rankings.sections.length > 1 && (
                    <div className="w-full space-y-1.5 sm:w-48">
                        <Label htmlFor="sport-ranking-division">
                            Results by category
                        </Label>
                        <Select value={section.key} onValueChange={setDivision}>
                            <SelectTrigger
                                id="sport-ranking-division"
                                className="w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {rankings.sections.map(({ key, label }) => (
                                    <SelectItem key={key} value={key}>
                                        {label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
            </CardHeader>
            <CardContent>
                {section.status === 'empty' ? (
                    <div className="rounded-lg border border-dashed px-4 py-10 text-center">
                        <ListOrdered className="mx-auto mb-3 size-7 text-muted-foreground" />
                        <p className="font-medium">No results yet</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Rankings will appear after results are recorded.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-lg border">
                        <Table>
                            <TableCaption className="sr-only">
                                {sportName} — {section.label}
                            </TableCaption>
                            <TableHeader className="bg-muted/50">
                                <TableRow>
                                    <TableHead
                                        scope="col"
                                        className="w-16 px-3 sm:px-4"
                                    >
                                        Place
                                    </TableHead>
                                    <TableHead
                                        scope="col"
                                        className="min-w-24 px-2 sm:px-4"
                                    >
                                        Participant
                                    </TableHead>
                                    {section.metric_label && (
                                        <TableHead
                                            scope="col"
                                            className="px-2 text-right sm:px-4"
                                        >
                                            {section.metric_label}
                                        </TableHead>
                                    )}
                                    {hasNotes && (
                                        <TableHead
                                            scope="col"
                                            className="px-2 sm:px-4"
                                        >
                                            Result
                                        </TableHead>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {section.rows.map((row) => (
                                    <TableRow key={row.id}>
                                        <TableCell className="px-3 py-2.5 sm:px-4">
                                            <Place {...row} />
                                        </TableCell>
                                        <TableCell className="px-2 py-2.5 whitespace-normal sm:px-4">
                                            <div className="flex items-center gap-2">
                                                <CompetitionTeamAvatar name={row.participant} logoUrl={row.logo_url} className="size-6 sm:size-7" />
                                                <div>
                                                    <p className="font-medium break-words">
                                                        {row.participant}
                                                    </p>
                                                    {row.department &&
                                                        row.department !==
                                                            row.participant && (
                                                            <p className="text-xs break-words text-muted-foreground">
                                                                {row.department}
                                                            </p>
                                                        )}
                                                </div>
                                            </div>
                                        </TableCell>
                                        {section.metric_label && (
                                            <TableCell className="px-2 text-right font-medium tabular-nums sm:px-4">
                                                {row.metric ?? '—'}
                                            </TableCell>
                                        )}
                                        {hasNotes && (
                                            <TableCell className="px-2 text-xs whitespace-normal text-muted-foreground sm:px-4 sm:text-sm">
                                                {row.note ?? '—'}
                                            </TableCell>
                                        )}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
