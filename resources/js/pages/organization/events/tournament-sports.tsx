import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ChevronRight, Trophy } from 'lucide-react';

import { index as sportsIndex } from '@/actions/App/Http/Controllers/Organization/SportController';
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
import AppLayout from '@/layouts/app-layout';
import type {
    BreadcrumbItem,
    EventResource,
    SportEventResource,
} from '@/types';

interface TournamentSportsPageProps {
    event: { data: EventResource };
    sports: { data: SportEventResource[] };
}

export default function TournamentSportsPage({
    event: eventProp,
    sports,
}: TournamentSportsPageProps) {
    const event = eventProp.data;

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Sports and Cultural', href: sportsIndex.url() },
        { title: event.title, href: sportsIndex.url() },
        { title: 'Tournament', href: sportsIndex.url() },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · Sports & Cultural`} />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex items-center justify-between border-b border-border pb-6">
                    <div className="space-y-2">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="-ml-2 gap-1 text-muted-foreground"
                            asChild
                        >
                            <Link href={sportsIndex.url()}>
                                <ArrowLeft className="h-4 w-4" /> Back to Sports &amp; Cultural
                            </Link>
                        </Button>
                        <h2 className="text-2xl font-bold tracking-tight md:text-3xl">
                            {event.title}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            This competition includes multiple sports sub-events. Manage teams, schedules, and scores for each sport separately.
                        </p>
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    {sports.data.map((sport) => (
                        <Card
                            key={sport.id}
                            className="border-border/70 shadow-sm transition-all hover:border-primary/50"
                        >
                            <CardHeader>
                                <div className="mb-2 flex items-center gap-2">
                                    <Trophy className="h-4 w-4 text-primary" />
                                    <Badge variant="outline" className="capitalize">
                                        {sport.format}
                                    </Badge>
                                </div>
                                <CardTitle className="text-xl">{sport.sport_type}</CardTitle>
                                <CardDescription>
                                    {sport.teams_count ?? 0} teams ·{' '}
                                    {sport.matches_count ?? 0} matches ·{' '}
                                    {(
                                        sport.bracket_format || 'none'
                                    ).replaceAll('_', ' ')}
                                    {sport.playoff_format !== 'none'
                                        ? ` + ${sport.playoff_format.replaceAll('_', ' ')} playoffs`
                                        : ''}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Button asChild className="w-full">
                                    <Link
                                        href={tournamentShow.url({
                                            event: event.id,
                                            sportEvent: sport.id!,
                                        })}
                                    >
                                        Manage Tournament{' '}
                                        <ChevronRight className="ml-1 h-4 w-4" />
                                    </Link>
                                </Button>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
