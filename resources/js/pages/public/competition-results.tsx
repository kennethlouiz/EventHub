import { Head, Link } from '@inertiajs/react';
import { Trophy } from 'lucide-react';
import { useState } from 'react';

import {
    EliminationBracket,
    type BracketMatch,
} from '@/components/tournament/elimination-bracket';
import {
    SportRankingsTable,
    type SportRankings,
} from '@/components/tournament/sport-rankings-table';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { swissResults } from '@/lib/swiss';
import { home } from '@/routes';

interface Category {
    key: string;
    name: string;
}

interface SportResults extends Category {
    kind: 'sport';
    champion: string | null;
    matches: BracketMatch[];
    rankings: SportRankings;
}

interface CulturalResults extends Category {
    kind: 'cultural';
    placements: Array<{
        rank: number | null;
        result_label: string;
        name: string | null;
        team: string | null;
        points: number;
    }>;
}

interface SwissResults extends Category {
    kind: 'swiss';
    standings: Array<{
        rank: number;
        name: string;
        department: string | null;
        points: number;
        buchholz: number;
        sonneborn_berger: number;
    }>;
    rounds: Array<{
        number: number;
        pairings: Array<{
            board: number;
            white_name: string | null;
            black_name: string | null;
            bye_name: string | null;
            result: string | null;
        }>;
    }>;
}

function ResultsTable({
    title,
    columns,
    rows,
    empty,
}: {
    title: string;
    columns: string[];
    rows: Array<Array<string | number | null>>;
    empty?: string;
}) {
    return (
        <section className="overflow-hidden rounded-xl border bg-card">
            <h3 className="border-b px-4 py-3 font-semibold sm:px-6">
                {title}
            </h3>
            {rows.length === 0 ? (
                <p className="px-4 py-5 text-sm text-muted-foreground sm:px-6">
                    {empty}
                </p>
            ) : (
                <Table>
                    <TableCaption className="sr-only">{title}</TableCaption>
                    <TableHeader className="bg-muted/40">
                        <TableRow>
                            {columns.map((column) => (
                                <TableHead
                                    key={column}
                                    scope="col"
                                    className="px-4 sm:px-6"
                                >
                                    {column}
                                </TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map((row, index) => (
                            <TableRow key={index}>
                                {row.map((cell, column) => (
                                    <TableCell
                                        key={columns[column]}
                                        className="px-4 py-3 sm:px-6"
                                    >
                                        {cell ?? '—'}
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}
        </section>
    );
}

function matchResult(match: BracketMatch): string {
    if (match.status === 'cancelled') {
        return 'Cancelled';
    }
    if (match.status !== 'completed') {
        return 'Pending result';
    }
    if (match.result_type === 'forfeit' || match.result_type === 'bye') {
        const winner =
            match.winner_team_id === match.home_team_id
                ? match.home_team?.name
                : match.away_team?.name;
        return winner
            ? `${winner} · ${match.result_type === 'forfeit' ? 'Win by forfeit' : 'Bye'}`
            : 'Completed';
    }

    return (
        match.score_display ??
        (match.home_score !== null && match.away_score !== null
            ? `${match.home_score} – ${match.away_score}`
            : 'Completed')
    );
}

function SportResultsView({ sport }: { sport: SportResults }) {
    const brackets = new Map<string, BracketMatch[]>();
    const matches: BracketMatch[] = [];
    for (const match of sport.matches) {
        if (
            ['main', 'round_robin', 'grand_final_reset'].includes(match.phase)
        ) {
            matches.push(match);
            continue;
        }
        const division = match.division ?? 'Elimination bracket';
        const bracket = brackets.get(division) ?? [];
        bracket.push(match);
        brackets.set(division, bracket);
    }

    return (
        <div className="min-w-0 space-y-6">
            {sport.champion && (
                <p className="flex items-center gap-2 font-medium">
                    <Trophy
                        className="size-5 text-primary"
                        aria-hidden="true"
                    />
                    Champion · {sport.champion}
                </p>
            )}
            <SportRankingsTable
                sportName={sport.name}
                rankings={sport.rankings}
            />
            {Array.from(brackets, ([division, bracket]) => (
                <section key={division} className="min-w-0 space-y-3">
                    <h3 className="text-lg font-semibold">{division}</h3>
                    <EliminationBracket matches={bracket} />
                </section>
            ))}
            {(matches.length > 0 || brackets.size === 0) && (
                <ResultsTable
                    title="Matchups"
                    columns={['Round', 'Home', 'Away', 'Result']}
                    rows={matches.map((match) => [
                        match.phase === 'grand_final_reset'
                            ? 'Grand final reset'
                            : match.round,
                        match.home_team?.name ?? 'TBD',
                        match.away_team?.name ?? 'TBD',
                        matchResult(match),
                    ])}
                    empty="No matchups have been set."
                />
            )}
        </div>
    );
}

function SwissResultsView({ swiss }: { swiss: SwissResults }) {
    return (
        <div className="space-y-6">
            <ResultsTable
                title="Standings"
                columns={[
                    'Place',
                    'Player',
                    'Department',
                    'Points',
                    'Buchholz',
                    'Sonneborn–Berger',
                ]}
                rows={swiss.standings.map((player) => [
                    player.rank,
                    player.name,
                    player.department,
                    player.points,
                    player.buchholz,
                    player.sonneborn_berger,
                ])}
                empty="No Swiss rounds have been published."
            />
            {swiss.rounds.map((round) => (
                <ResultsTable
                    key={round.number}
                    title={`Round ${round.number}`}
                    columns={['Board', 'White', 'Black', 'Result']}
                    rows={round.pairings.map((pairing) => [
                        pairing.board,
                        pairing.bye_name ?? pairing.white_name,
                        pairing.black_name,
                        pairing.bye_name
                            ? 'Bye'
                            : (swissResults[pairing.result ?? ''] ??
                              'Pending result'),
                    ])}
                />
            ))}
        </div>
    );
}

export default function CompetitionResults({
    event,
    categories,
}: {
    event: { title: string; organization: string | null; status: string };
    categories: Array<SportResults | CulturalResults | SwissResults>;
}) {
    const [selected, setSelected] = useState(categories[0]?.key);
    const category =
        categories.find((item) => item.key === selected) ?? categories[0];

    return (
        <div className="min-h-screen bg-background text-foreground">
            <Head title={`${event.title} Results`} />

            <header className="border-b">
                <div className="mx-auto flex max-w-6xl items-center px-4 py-4 sm:px-6">
                    <Link
                        href={home()}
                        className="inline-flex items-center gap-2 font-semibold hover:text-primary"
                    >
                        <img
                            src="/logo.png"
                            alt=""
                            className="size-8 rounded object-contain"
                        />
                        CSPC EventHub
                    </Link>
                </div>
            </header>

            <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
                <div className="space-y-2 border-b pb-6">
                    <p className="text-sm font-medium text-primary">
                        Competition Results
                    </p>
                    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                        {event.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2">
                        {event.organization && (
                            <p className="text-sm text-muted-foreground">
                                {event.organization}
                            </p>
                        )}
                        <Badge variant="outline" className="capitalize">
                            {event.status}
                        </Badge>
                    </div>
                </div>

                {category ? (
                    <section className="space-y-5">
                        {categories.length > 1 && (
                            <div className="grid max-w-sm gap-1.5">
                                <Label htmlFor="results-category">
                                    Competition category
                                </Label>
                                <select
                                    id="results-category"
                                    value={category.key}
                                    onChange={(event) =>
                                        setSelected(event.target.value)
                                    }
                                    className="h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring"
                                >
                                    {categories.map((item) => (
                                        <option key={item.key} value={item.key}>
                                            {item.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <h2 className="text-xl font-semibold">
                            {category.name}
                        </h2>
                        {category.kind === 'sport' && (
                            <SportResultsView
                                key={category.key}
                                sport={category}
                            />
                        )}
                        {category.kind === 'swiss' && (
                            <SwissResultsView swiss={category} />
                        )}
                        {category.kind === 'cultural' && (
                            <ResultsTable
                                title="Final rankings"
                                columns={[
                                    'Result',
                                    'Contestant',
                                    'Team',
                                    'Points',
                                ]}
                                rows={category.placements.map((entry) => [
                                    entry.result_label,
                                    entry.name,
                                    entry.team,
                                    entry.points,
                                ])}
                                empty="Rankings have not been finalized."
                            />
                        )}
                    </section>
                ) : (
                    <p className="text-muted-foreground">
                        No competition results yet.
                    </p>
                )}
            </main>
        </div>
    );
}
