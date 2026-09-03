import { Head, Link, usePage } from '@inertiajs/react';
import {
    Trophy,
    Users,
    ChevronRight,
    Calendar,
    Gamepad2,
    BarChart3,
    Music2,
} from 'lucide-react';

import { show as eventShow } from '@/actions/App/Http/Controllers/Organization/EventController';
import {
    create as createCompetition,
    edit as editCompetition,
    index as sportsIndex,
} from '@/actions/App/Http/Controllers/Organization/SportController';
import { show as tournamentShow } from '@/actions/App/Http/Controllers/Organization/TournamentController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem } from '@/types';

interface TournamentCard {
    id: number;
    sport_type: string;
    format: string;
    bracket_format: string | null;
    teams_count: number;
    matches_count: number;
    completed_matches_count: number;
    event: {
        id: number;
        title: string;
        description: string | null;
        status: string;
        start_datetime: string | null;
        end_datetime: string | null;
    };
}

interface CulturalCompetitionCard {
    id: number;
    title: string;
    description: string | null;
    status: string;
    competition_kind: string;
    cultural_types: string[];
    start_datetime: string | null;
    end_datetime: string | null;
}

interface SportsIndexProps {
    tournaments: TournamentCard[];
    culturalCompetitions: CulturalCompetitionCard[];
    stats: {
        tournaments: number;
        active: number;
        teams: number;
        matches: number;
        cultural: number;
    };
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return 'TBA';
    }

    return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function progressPercent(tournament: TournamentCard): number {
    if (tournament.matches_count === 0) {
        return 0;
    }

    return Math.round(
        (tournament.completed_matches_count / tournament.matches_count) * 100,
    );
}

export default function Sports({
    tournaments,
    culturalCompetitions,
    stats,
}: SportsIndexProps) {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(
        auth.workspace?.department ?? auth.user.department,
    );
    const isEmpty =
        tournaments.length === 0 && culturalCompetitions.length === 0;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Sports and Cultural', href: sportsIndex.url() },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Sports and Cultural" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 border-b border-border pb-8 md:flex-row md:items-center">
                    <div className="flex items-center gap-4">
                        <div
                            className={cn(
                                'rounded-xl p-3 shadow-lg shadow-primary/20',
                                deptColors?.iconBg,
                                deptColors?.iconText,
                                deptColors?.darkIconBg,
                                deptColors?.darkIconText,
                            )}
                        >
                            <Trophy className="h-8 w-8" />
                        </div>
                        <div>
                            <h2 className="text-3xl font-bold tracking-tight">
                                Sports and Cultural
                            </h2>
                            <p className="text-lg text-muted-foreground">
                                Create competitions and manage each sport
                                tournament separately.
                            </p>
                        </div>
                    </div>
                    <Button
                        className="rounded-xl shadow-lg shadow-primary/20"
                        asChild
                    >
                        <Link href={createCompetition.url()}>
                            <Gamepad2 className="mr-2 h-4 w-4" />
                            Create Competition
                        </Link>
                    </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                    {[
                        {
                            label: 'Sports',
                            value: stats.tournaments,
                            icon: Trophy,
                            color: 'text-yellow-500',
                            bg: 'bg-yellow-500/10',
                        },
                        {
                            label: 'Active',
                            value: stats.active,
                            icon: BarChart3,
                            color: 'text-purple-500',
                            bg: 'bg-purple-500/10',
                        },
                        {
                            label: 'Total Teams',
                            value: stats.teams,
                            icon: Users,
                            color: 'text-blue-500',
                            bg: 'bg-blue-500/10',
                        },
                        {
                            label: 'Matches',
                            value: stats.matches,
                            icon: Calendar,
                            color: 'text-green-500',
                            bg: 'bg-green-500/10',
                        },
                    ].map((stat) => (
                        <Card
                            key={stat.label}
                            className="border-border/50 shadow-sm"
                        >
                            <CardContent className="flex items-center justify-between p-6">
                                <div>
                                    <p className="text-sm font-medium text-muted-foreground">
                                        {stat.label}
                                    </p>
                                    <p className="mt-1 text-2xl font-bold">
                                        {stat.value}
                                    </p>
                                </div>
                                <div className={cn('rounded-lg p-2', stat.bg)}>
                                    <stat.icon
                                        className={cn('h-6 w-6', stat.color)}
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {isEmpty ? (
                    <Card className="border-dashed">
                        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                            <Trophy className="mb-3 h-8 w-8 text-muted-foreground" />
                            <p className="text-muted-foreground">
                                No competitions yet. Create a sports or cultural
                                competition to get started.
                            </p>
                            <Button className="mt-4" asChild>
                                <Link href={createCompetition.url()}>
                                    Create Competition
                                </Link>
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <>
                        <div className="space-y-6">
                            <h3 className="text-xl font-bold">Your Sports</h3>

                            {tournaments.length === 0 ? (
                                <Card className="border-dashed">
                                    <CardContent className="py-10 text-center text-muted-foreground">
                                        No sports tournaments yet. Add sports
                                        when creating a competition.
                                    </CardContent>
                                </Card>
                            ) : (
                                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                                    {tournaments.map((tournament) => {
                                        const progress =
                                            progressPercent(tournament);

                                        return (
                                            <Card
                                                key={tournament.id}
                                                className="group border-border/50 transition-all hover:border-primary/40 hover:shadow-md"
                                            >
                                                <CardHeader className="pb-4">
                                                    <div className="mb-2 flex items-center justify-between">
                                                        <Badge
                                                            variant="secondary"
                                                            className="text-[10px] uppercase"
                                                        >
                                                            {
                                                                tournament.event
                                                                    .status
                                                            }
                                                        </Badge>
                                                        <span className="text-xs font-medium text-muted-foreground">
                                                            {
                                                                tournament.sport_type
                                                            }
                                                        </span>
                                                    </div>
                                                    <CardTitle className="text-lg transition-colors group-hover:text-primary">
                                                        {tournament.event.title}
                                                    </CardTitle>
                                                    <CardDescription className="mt-2 line-clamp-2">
                                                        {tournament.event
                                                            .description ||
                                                            `${tournament.sport_type} tournament`}
                                                    </CardDescription>
                                                </CardHeader>
                                                <CardContent className="space-y-4">
                                                    <div className="flex items-center justify-between text-sm">
                                                        <span className="flex items-center gap-1.5 text-muted-foreground">
                                                            <Users className="h-4 w-4" />
                                                            {
                                                                tournament.teams_count
                                                            }{' '}
                                                            Teams
                                                        </span>
                                                        <span className="font-bold">
                                                            {progress}% Complete
                                                        </span>
                                                    </div>
                                                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                        <div
                                                            className={cn(
                                                                'h-full transition-all duration-500',
                                                                deptColors?.className ||
                                                                    'bg-primary',
                                                            )}
                                                            style={{
                                                                width: `${progress}%`,
                                                            }}
                                                        />
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        {formatDate(
                                                            tournament.event
                                                                .start_datetime,
                                                        )}{' '}
                                                        –{' '}
                                                        {formatDate(
                                                            tournament.event
                                                                .end_datetime,
                                                        )}
                                                    </p>
                                                    <div className="flex gap-2">
                                                        <Button
                                                            variant="ghost"
                                                            className="flex-1 rounded-xl text-xs font-bold group-hover:bg-primary/5 group-hover:text-primary"
                                                            asChild
                                                        >
                                                            <Link
                                                                href={tournamentShow.url(
                                                                    {
                                                                        event: tournament
                                                                            .event
                                                                            .id,
                                                                        sportEvent:
                                                                            tournament.id,
                                                                    },
                                                                )}
                                                            >
                                                                Manage{' '}
                                                                {
                                                                    tournament.sport_type
                                                                }{' '}
                                                                <ChevronRight className="ml-2 h-4 w-4" />
                                                            </Link>
                                                        </Button>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            className="rounded-xl"
                                                            asChild
                                                        >
                                                            <Link
                                                                href={editCompetition.url(
                                                                    tournament
                                                                        .event
                                                                        .id,
                                                                )}
                                                            >
                                                                Edit
                                                            </Link>
                                                        </Button>
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {culturalCompetitions.length > 0 && (
                            <div className="space-y-6">
                                <h3 className="text-xl font-bold">
                                    Cultural Competitions
                                </h3>
                                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                                    {culturalCompetitions.map((competition) => (
                                        <Card
                                            key={competition.id}
                                            className="group border-border/50 transition-all hover:border-primary/40 hover:shadow-md"
                                        >
                                            <CardHeader className="pb-4">
                                                <div className="mb-2 flex items-center justify-between">
                                                    <Badge
                                                        variant="secondary"
                                                        className="text-[10px] uppercase"
                                                    >
                                                        {competition.status}
                                                    </Badge>
                                                    <Music2 className="h-4 w-4 text-muted-foreground" />
                                                </div>
                                                <CardTitle className="text-lg transition-colors group-hover:text-primary">
                                                    {competition.title}
                                                </CardTitle>
                                                <CardDescription className="mt-2 line-clamp-2">
                                                    {competition.cultural_types
                                                        .length > 0
                                                        ? competition.cultural_types.join(
                                                              ', ',
                                                          )
                                                        : competition.description ||
                                                          'Cultural competition'}
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent className="space-y-4">
                                                <p className="text-xs text-muted-foreground">
                                                    {formatDate(
                                                        competition.start_datetime,
                                                    )}{' '}
                                                    –{' '}
                                                    {formatDate(
                                                        competition.end_datetime,
                                                    )}
                                                </p>
                                                <div className="flex gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        className="flex-1 rounded-xl text-xs font-bold group-hover:bg-primary/5 group-hover:text-primary"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={eventShow.url(
                                                                competition.id,
                                                            )}
                                                        >
                                                            Open workspace{' '}
                                                            <ChevronRight className="ml-2 h-4 w-4" />
                                                        </Link>
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="rounded-xl"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={editCompetition.url(
                                                                competition.id,
                                                            )}
                                                        >
                                                            Edit
                                                        </Link>
                                                    </Button>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </AppLayout>
    );
}
