import { useState, useMemo } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    Trophy,
    Users,
    ChevronRight,
    Calendar,
    Gamepad2,
    BarChart3,
    Music2,
    Layers,
    Search,
    Shield,
    MapPin,
    Eye,
    Swords,
    Sparkles,
    CalendarClock,
    Flame,
    CheckCircle2,
    ExternalLink,
    Filter,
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
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem } from '@/types';

export interface SportSubEvent {
    id: number;
    sport_type: string;
    format: string;
    bracket_format: string | null;
    sport_venue?: string | null;
    match_duration_minutes?: number;
    teams_count: number;
    matches_count: number;
    completed_matches_count: number;
}

export interface CulturalSubEvent {
    id: number;
    cultural_type: string;
    venue?: string | null;
    schedule?: string | null;
    entries_count: number;
}

export interface DeclaredTeamItem {
    id: number;
    name: string;
    code?: string | null;
    color?: string | null;
    department?: string | null;
}

export interface CompetitionEventCard {
    id: number;
    title: string;
    description: string | null;
    status: string;
    venue: string | null;
    competition_kind: string;
    start_datetime: string | null;
    end_datetime: string | null;
    declared_teams: DeclaredTeamItem[];
    sports: SportSubEvent[];
    cultural_events: CulturalSubEvent[];
    stats: {
        sports_count: number;
        cultural_count: number;
        teams_count: number;
        matches_count: number;
        completed_matches_count: number;
        progress_percent: number;
    };
}

interface TournamentLegacyCard {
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

interface CulturalLegacyCard {
    id: number;
    title: string;
    description: string | null;
    status: string;
    competition_kind: string;
    cultural_types: string[];
    cultural_events?: Array<{ id: number; cultural_type: string }>;
    start_datetime: string | null;
    end_datetime: string | null;
}

interface SportsIndexProps {
    competitions?: CompetitionEventCard[];
    tournaments?: TournamentLegacyCard[];
    culturalCompetitions?: CulturalLegacyCard[];
    stats: {
        competitions?: number;
        active_competitions?: number;
        tournaments: number;
        active: number;
        teams: number;
        matches: number;
        cultural: number;
    };
}

function formatDate(iso: string | null): string {
    if (!iso) return 'TBA';
    return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function getSportDivision(sportType: string): { label: string; badgeClass: string } | null {
    const lower = sportType.toLowerCase();
    if (lower.includes("women's") || lower.includes("women") || lower.includes("girls")) {
        return {
            label: "Women's",
            badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30',
        };
    }
    if (lower.includes("men's") || lower.includes("men") || lower.includes("boys")) {
        return {
            label: "Men's",
            badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30',
        };
    }
    if (lower.includes("mixed")) {
        return {
            label: "Mixed",
            badgeClass: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30',
        };
    }
    return null;
}

export default function Sports({
    competitions = [],
    tournaments = [],
    culturalCompetitions = [],
    stats,
}: SportsIndexProps) {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(
        auth.workspace?.department ?? auth.user.department,
    );

    const [selectedEvent, setSelectedEvent] = useState<CompetitionEventCard | null>(null);
    const [sportFilter, setSportFilter] = useState<'all' | 'men' | 'women' | 'team' | 'individual'>('all');
    const [searchQuery, setSearchQuery] = useState('');

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Sports and Cultural', href: sportsIndex.url() },
    ];

    // Fallback: If competitions is empty but tournaments exist, construct event cards from tournaments
    const eventCards: CompetitionEventCard[] = useMemo(() => {
        if (competitions && competitions.length > 0) {
            return competitions;
        }

        // Group legacy tournaments by event
        const map = new Map<number, CompetitionEventCard>();
        tournaments.forEach((t) => {
            if (!t.event?.id) return;
            const existing = map.get(t.event.id);
            const sportSub: SportSubEvent = {
                id: t.id,
                sport_type: t.sport_type,
                format: t.format,
                bracket_format: t.bracket_format,
                teams_count: t.teams_count,
                matches_count: t.matches_count,
                completed_matches_count: t.completed_matches_count,
            };

            if (existing) {
                existing.sports.push(sportSub);
                existing.stats.sports_count = existing.sports.length;
                existing.stats.matches_count += t.matches_count;
                existing.stats.completed_matches_count += t.completed_matches_count;
                existing.stats.progress_percent =
                    existing.stats.matches_count > 0
                        ? Math.round(
                              (existing.stats.completed_matches_count /
                                  existing.stats.matches_count) *
                                  100,
                          )
                        : 0;
            } else {
                map.set(t.event.id, {
                    id: t.event.id,
                    title: t.event.title,
                    description: t.event.description,
                    status: t.event.status,
                    venue: 'CSPC Campus',
                    competition_kind: 'sports',
                    start_datetime: t.event.start_datetime,
                    end_datetime: t.event.end_datetime,
                    declared_teams: [],
                    sports: [sportSub],
                    cultural_events: [],
                    stats: {
                        sports_count: 1,
                        cultural_count: 0,
                        teams_count: t.teams_count,
                        matches_count: t.matches_count,
                        completed_matches_count: t.completed_matches_count,
                        progress_percent:
                            t.matches_count > 0
                                ? Math.round(
                                      (t.completed_matches_count /
                                          t.matches_count) *
                                          100,
                                  )
                                : 0,
                    },
                });
            }
        });

        // Also add cultural competitions that might not have sport events
        culturalCompetitions.forEach((c) => {
            if (!map.has(c.id)) {
                map.set(c.id, {
                    id: c.id,
                    title: c.title,
                    description: c.description,
                    status: c.status,
                    venue: 'CSPC Auditorium',
                    competition_kind: 'cultural',
                    start_datetime: c.start_datetime,
                    end_datetime: c.end_datetime,
                    declared_teams: [],
                    sports: [],
                    cultural_events: (c.cultural_events || []).map((ce) => ({
                        id: ce.id,
                        cultural_type: ce.cultural_type,
                        entries_count: 0,
                    })),
                    stats: {
                        sports_count: 0,
                        cultural_count: c.cultural_types?.length || 0,
                        teams_count: 0,
                        matches_count: 0,
                        completed_matches_count: 0,
                        progress_percent: 0,
                    },
                });
            } else {
                const existing = map.get(c.id)!;
                existing.competition_kind = 'sports_and_cultural';
                existing.cultural_events = (c.cultural_events || []).map((ce) => ({
                    id: ce.id,
                    cultural_type: ce.cultural_type,
                    entries_count: 0,
                }));
                existing.stats.cultural_count = existing.cultural_events.length;
            }
        });

        return Array.from(map.values());
    }, [competitions, tournaments, culturalCompetitions]);

    const isEmpty = eventCards.length === 0;

    // Filter sports in dialog
    const filteredSports = useMemo(() => {
        if (!selectedEvent) return [];
        let list = selectedEvent.sports;

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            list = list.filter((s) => s.sport_type.toLowerCase().includes(q));
        }

        if (sportFilter === 'men') {
            list = list.filter((s) => {
                const div = getSportDivision(s.sport_type);
                return div?.label === "Men's";
            });
        } else if (sportFilter === 'women') {
            list = list.filter((s) => {
                const div = getSportDivision(s.sport_type);
                return div?.label === "Women's";
            });
        } else if (sportFilter === 'team') {
            list = list.filter((s) => s.format === 'team');
        } else if (sportFilter === 'individual') {
            list = list.filter((s) => s.format === 'individual');
        }

        return list;
    }, [selectedEvent, sportFilter, searchQuery]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Sports and Cultural Competitions" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                {/* Header */}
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
                            <p className="text-muted-foreground">
                                Manage sports tournaments and cultural competitions by event.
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

                {/* Top Stat Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                        {
                            label: 'Competitions',
                            value: stats.competitions ?? eventCards.length,
                            icon: Layers,
                            color: 'text-amber-500',
                            bg: 'bg-amber-500/10',
                        },
                        {
                            label: 'Active Events',
                            value: stats.active_competitions ?? stats.active,
                            icon: BarChart3,
                            color: 'text-emerald-500',
                            bg: 'bg-emerald-500/10',
                        },
                        {
                            label: 'Sports Categories',
                            value:
                                eventCards.reduce((acc, c) => acc + c.sports.length, 0) ||
                                stats.tournaments,
                            icon: Trophy,
                            color: 'text-blue-500',
                            bg: 'bg-blue-500/10',
                        },
                        {
                            label: 'Total Matches',
                            value:
                                eventCards.reduce(
                                    (acc, c) => acc + c.stats.matches_count,
                                    0,
                                ) || stats.matches,
                            icon: CalendarClock,
                            color: 'text-purple-500',
                            bg: 'bg-purple-500/10',
                        },
                    ].map((stat, idx) => (
                        <Card key={idx}>
                            <CardContent className="flex items-center justify-between p-6">
                                <div>
                                    <p className="text-sm font-medium text-muted-foreground">
                                        {stat.label}
                                    </p>
                                    <p className="mt-1 text-2xl font-bold">
                                        {stat.value}
                                    </p>
                                </div>
                                <div className={cn('rounded-lg p-2.5', stat.bg)}>
                                    <stat.icon
                                        className={cn('h-6 w-6', stat.color)}
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* Empty State */}
                {isEmpty ? (
                    <Card className="border-dashed">
                        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                            <Trophy className="mb-3 h-10 w-10 text-muted-foreground/60" />
                            <h3 className="text-lg font-semibold">No Competitions Created Yet</h3>
                            <p className="mt-1 text-sm text-muted-foreground max-w-sm">
                                Create an intramural or sportsfest competition to manage all sports brackets and cultural categories in one place.
                            </p>
                            <Button className="mt-5" asChild>
                                <Link href={createCompetition.url()}>
                                    <Gamepad2 className="mr-2 h-4 w-4" />
                                    Create Competition
                                </Link>
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    /* Competition Event Cards */
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-xl font-bold">
                                    Your Competition Events ({eventCards.length})
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    Each event groups all of its sports tournaments, cultural contests, and declared teams.
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                            {eventCards.map((event) => {
                                const hasCultural =
                                    event.competition_kind === 'cultural' ||
                                    event.competition_kind === 'sports_and_cultural' ||
                                    event.cultural_events.length > 0;
                                const hasSports =
                                    event.competition_kind === 'sports' ||
                                    event.competition_kind === 'sports_and_cultural' ||
                                    event.sports.length > 0;

                                return (
                                    <Card
                                        key={event.id}
                                        className="group relative overflow-hidden border-border/70 shadow-sm transition-all hover:border-primary/50 hover:shadow-lg flex flex-col justify-between"
                                    >
                                        <CardHeader className="pb-4">
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <Badge
                                                            variant="secondary"
                                                            className="text-[10px] uppercase font-bold tracking-wider"
                                                        >
                                                            {event.status}
                                                        </Badge>
                                                        {event.competition_kind === 'sports_and_cultural' && (
                                                            <Badge
                                                                variant="outline"
                                                                className="text-[10px] font-semibold bg-gradient-to-r from-blue-500/10 to-purple-500/10 border-blue-500/30 text-foreground"
                                                            >
                                                                Sports &amp; Cultural
                                                            </Badge>
                                                        )}
                                                        {event.competition_kind === 'sports' && (
                                                            <Badge
                                                                variant="outline"
                                                                className="text-[10px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30"
                                                            >
                                                                Sports Only
                                                            </Badge>
                                                        )}
                                                        {event.competition_kind === 'cultural' && (
                                                            <Badge
                                                                variant="outline"
                                                                className="text-[10px] font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30"
                                                            >
                                                                Cultural Only
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <CardTitle className="text-xl font-bold tracking-tight transition-colors group-hover:text-primary pt-1">
                                                        {event.title}
                                                    </CardTitle>
                                                </div>
                                            </div>

                                            <CardDescription className="line-clamp-2 text-xs pt-1">
                                                {event.description ||
                                                    'Intramurals / Sportsfest competition tournament event.'}
                                            </CardDescription>

                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-xs text-muted-foreground">
                                                <span className="flex items-center gap-1.5">
                                                    <Calendar className="size-3.5 text-primary/70" />
                                                    {formatDate(event.start_datetime)} – {formatDate(event.end_datetime)}
                                                </span>
                                                {event.venue && (
                                                    <span className="flex items-center gap-1.5">
                                                        <MapPin className="size-3.5 text-primary/70" />
                                                        {event.venue}
                                                    </span>
                                                )}
                                            </div>
                                        </CardHeader>

                                        <CardContent className="space-y-4 pt-0">
                                            {/* Declared Teams Preview */}
                                            {event.declared_teams.length > 0 && (
                                                <div className="space-y-1.5 rounded-xl bg-muted/40 border border-border/60 p-2.5">
                                                    <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                                                        <span className="flex items-center gap-1">
                                                            <Shield className="size-3 text-amber-500" />
                                                            Declared Teams ({event.declared_teams.length})
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {event.declared_teams.map((t) => (
                                                            <span
                                                                key={t.id}
                                                                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border bg-background/80"
                                                                style={{
                                                                    borderColor: t.color ? `${t.color}50` : undefined,
                                                                }}
                                                            >
                                                                <span
                                                                    className="size-2 rounded-full shrink-0"
                                                                    style={{ backgroundColor: t.color || '#3b82f6' }}
                                                                />
                                                                <span>{t.name}</span>
                                                                {t.code && (
                                                                    <span className="text-[10px] text-muted-foreground font-mono">
                                                                        ({t.code})
                                                                    </span>
                                                                )}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Summary Badges */}
                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                                                <div className="rounded-xl border border-border/70 bg-card p-2">
                                                    <p className="text-[10px] text-muted-foreground uppercase font-medium">Sports</p>
                                                    <p className="text-base font-bold text-blue-600 dark:text-blue-400">
                                                        {event.sports.length}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-border/70 bg-card p-2">
                                                    <p className="text-[10px] text-muted-foreground uppercase font-medium">Cultural</p>
                                                    <p className="text-base font-bold text-purple-600 dark:text-purple-400">
                                                        {event.cultural_events.length}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-border/70 bg-card p-2">
                                                    <p className="text-[10px] text-muted-foreground uppercase font-medium">Teams</p>
                                                    <p className="text-base font-bold text-amber-600 dark:text-amber-400">
                                                        {event.declared_teams.length}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-border/70 bg-card p-2">
                                                    <p className="text-[10px] text-muted-foreground uppercase font-medium">Matches</p>
                                                    <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                                                        {event.stats.matches_count}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Progress Bar */}
                                            {event.stats.matches_count > 0 && (
                                                <div className="space-y-1.5">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="text-muted-foreground">Tournament Progress</span>
                                                        <span className="font-bold">{event.stats.progress_percent}%</span>
                                                    </div>
                                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                                        <div
                                                            className="h-full bg-primary transition-all duration-500"
                                                            style={{ width: `${event.stats.progress_percent}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {/* Card Action Buttons */}
                                            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border/60">
                                                <Button
                                                    onClick={() => {
                                                        setSelectedEvent(event);
                                                        setSportFilter('all');
                                                        setSearchQuery('');
                                                    }}
                                                    className="flex-1 font-semibold cursor-pointer shadow-xs"
                                                >
                                                    <Eye className="mr-1.5 size-4" />
                                                    View Details &amp; Categories ({event.sports.length + event.cultural_events.length})
                                                </Button>

                                                {event.sports.length > 0 && (
                                                    <Button
                                                        variant="outline"
                                                        asChild
                                                        className="font-medium"
                                                    >
                                                        <Link
                                                            href={tournamentShow.url({
                                                                event: event.id,
                                                                sportEvent: event.sports[0].id,
                                                            })}
                                                        >
                                                            <Trophy className="mr-1.5 size-3.5 text-primary" />
                                                            Tournaments
                                                        </Link>
                                                    </Button>
                                                )}

                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    asChild
                                                    className="shrink-0"
                                                    title="Edit Competition"
                                                >
                                                    <Link href={editCompetition.url(event.id)}>
                                                        <ExternalLink className="size-4 text-muted-foreground" />
                                                    </Link>
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* ========================================================= */}
            {/* EVENT CATEGORIES DETAIL MODAL                             */}
            {/* ========================================================= */}
            <Dialog
                open={selectedEvent !== null}
                onOpenChange={(open) => {
                    if (!open) setSelectedEvent(null);
                }}
            >
                <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
                    {selectedEvent && (
                        <>
                            {/* Modal Header */}
                            <div className="border-b border-border/70 p-6 bg-muted/20">
                                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                    <Badge variant="secondary" className="text-[10px] uppercase font-bold">
                                        {selectedEvent.status}
                                    </Badge>
                                    <Badge variant="outline" className="text-[10px]">
                                        {selectedEvent.competition_kind.replaceAll('_', ' ')}
                                    </Badge>
                                    <span className="text-xs text-muted-foreground">
                                        {formatDate(selectedEvent.start_datetime)} – {formatDate(selectedEvent.end_datetime)}
                                    </span>
                                </div>
                                <DialogTitle className="text-2xl font-bold tracking-tight">
                                    {selectedEvent.title}
                                </DialogTitle>
                                {selectedEvent.description && (
                                    <DialogDescription className="text-xs mt-1">
                                        {selectedEvent.description}
                                    </DialogDescription>
                                )}
                            </div>

                            {/* Modal Tabs Container */}
                            <div className="flex-1 overflow-y-auto p-6 space-y-4">
                                <Tabs defaultValue="sports" className="w-full">
                                    <TabsList className="w-full justify-start border-b border-border/60 rounded-none bg-transparent h-auto p-0 gap-6">
                                        <TabsTrigger
                                            value="sports"
                                            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-3 pt-2 text-sm font-semibold flex items-center gap-2"
                                        >
                                            <Trophy className="size-4 text-primary" />
                                            Sports Tournaments ({selectedEvent.sports.length})
                                        </TabsTrigger>
                                        {selectedEvent.cultural_events.length > 0 && (
                                            <TabsTrigger
                                                value="cultural"
                                                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-3 pt-2 text-sm font-semibold flex items-center gap-2"
                                            >
                                                <Music2 className="size-4 text-purple-500" />
                                                Cultural Competitions ({selectedEvent.cultural_events.length})
                                            </TabsTrigger>
                                        )}
                                        {selectedEvent.declared_teams.length > 0 && (
                                            <TabsTrigger
                                                value="teams"
                                                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-2 pb-3 pt-2 text-sm font-semibold flex items-center gap-2"
                                            >
                                                <Shield className="size-4 text-amber-500" />
                                                Declared Teams ({selectedEvent.declared_teams.length})
                                            </TabsTrigger>
                                        )}
                                    </TabsList>

                                    {/* SPORTS TAB */}
                                    <TabsContent value="sports" className="pt-4 space-y-4 focus-visible:outline-none">
                                        {/* Sports Filter Bar */}
                                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                                            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-muted/60 rounded-xl text-xs font-medium">
                                                {(
                                                    [
                                                        { id: 'all', label: 'All Categories' },
                                                        { id: 'men', label: "Men's" },
                                                        { id: 'women', label: "Women's" },
                                                        { id: 'team', label: 'Team Sports' },
                                                        { id: 'individual', label: 'Individuals' },
                                                    ] as const
                                                ).map((f) => (
                                                    <button
                                                        key={f.id}
                                                        type="button"
                                                        onClick={() => setSportFilter(f.id)}
                                                        className={cn(
                                                            'px-2.5 py-1 rounded-lg transition-all cursor-pointer',
                                                            sportFilter === f.id
                                                                ? 'bg-background text-foreground shadow-xs font-semibold'
                                                                : 'text-muted-foreground hover:text-foreground',
                                                        )}
                                                    >
                                                        {f.label}
                                                    </button>
                                                ))}
                                            </div>

                                            <div className="relative w-full sm:w-64">
                                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                                                <Input
                                                    type="search"
                                                    placeholder="Search sports..."
                                                    value={searchQuery}
                                                    onChange={(e) => setSearchQuery(e.target.value)}
                                                    className="h-8 pl-8 text-xs rounded-lg"
                                                />
                                            </div>
                                        </div>

                                        {/* Sports List Grid */}
                                        {filteredSports.length === 0 ? (
                                            <div className="py-12 text-center text-muted-foreground border border-dashed rounded-xl p-6">
                                                <Trophy className="mx-auto size-8 text-muted-foreground/40 mb-2" />
                                                <p className="text-sm font-medium">No sports match the selected filter</p>
                                                <Button
                                                    variant="link"
                                                    size="sm"
                                                    onClick={() => {
                                                        setSportFilter('all');
                                                        setSearchQuery('');
                                                    }}
                                                >
                                                    Clear filters
                                                </Button>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {filteredSports.map((sport) => {
                                                    const division = getSportDivision(sport.sport_type);
                                                    return (
                                                        <Card
                                                            key={sport.id}
                                                            className="border-border/60 hover:border-primary/40 transition-all bg-card/60"
                                                        >
                                                            <CardContent className="p-4 flex flex-col justify-between h-full space-y-3">
                                                                <div className="space-y-1.5">
                                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                                        {division && (
                                                                            <span
                                                                                className={cn(
                                                                                    'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border',
                                                                                    division.badgeClass,
                                                                                )}
                                                                            >
                                                                                {division.label}
                                                                            </span>
                                                                        )}
                                                                        <Badge
                                                                            variant="outline"
                                                                            className="text-[10px] font-medium capitalize"
                                                                        >
                                                                            {sport.format}
                                                                        </Badge>
                                                                        {sport.bracket_format && (
                                                                            <span className="text-[10px] text-muted-foreground">
                                                                                {sport.bracket_format.replaceAll('_', ' ')}
                                                                            </span>
                                                                        )}
                                                                    </div>

                                                                    <h4 className="font-bold text-sm text-foreground">
                                                                        {sport.sport_type}
                                                                    </h4>

                                                                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                                                        <span className="flex items-center gap-1">
                                                                            <Users className="size-3" />
                                                                            {sport.teams_count} {sport.format === 'individual' ? 'athletes' : 'teams'}
                                                                        </span>
                                                                        <span className="flex items-center gap-1">
                                                                            <CalendarClock className="size-3" />
                                                                            {sport.completed_matches_count}/{sport.matches_count} matches
                                                                        </span>
                                                                    </div>
                                                                </div>

                                                                <Button
                                                                    size="sm"
                                                                    className="w-full h-8 text-xs font-semibold cursor-pointer"
                                                                    asChild
                                                                >
                                                                    <Link
                                                                        href={tournamentShow.url({
                                                                            event: selectedEvent.id,
                                                                            sportEvent: sport.id,
                                                                        })}
                                                                    >
                                                                        Manage Tournament
                                                                        <ChevronRight className="ml-1 size-3.5" />
                                                                    </Link>
                                                                </Button>
                                                            </CardContent>
                                                        </Card>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </TabsContent>

                                    {/* CULTURAL TAB */}
                                    {selectedEvent.cultural_events.length > 0 && (
                                        <TabsContent value="cultural" className="pt-4 space-y-4 focus-visible:outline-none">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {selectedEvent.cultural_events.map((ce) => (
                                                    <Card
                                                        key={ce.id}
                                                        className="border-border/60 hover:border-purple-500/40 transition-all bg-card/60"
                                                    >
                                                        <CardContent className="p-4 flex flex-col justify-between h-full space-y-3">
                                                            <div className="space-y-1.5">
                                                                <Badge
                                                                    variant="outline"
                                                                    className="text-[10px] bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30"
                                                                >
                                                                    Cultural Contest
                                                                </Badge>
                                                                <h4 className="font-bold text-sm text-foreground">
                                                                    {ce.cultural_type}
                                                                </h4>
                                                                {ce.venue && (
                                                                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                                                                        <MapPin className="size-3 text-primary/70" />
                                                                        {ce.venue}
                                                                    </p>
                                                                )}
                                                            </div>

                                                            <Button
                                                                size="sm"
                                                                variant="secondary"
                                                                className="w-full h-8 text-xs font-semibold cursor-pointer"
                                                                asChild
                                                            >
                                                                <Link
                                                                    href={`/organization/events/${selectedEvent.id}/cultural/${ce.id}`}
                                                                >
                                                                    Scoring &amp; Entries
                                                                    <ChevronRight className="ml-1 size-3.5" />
                                                                </Link>
                                                            </Button>
                                                        </CardContent>
                                                    </Card>
                                                ))}
                                            </div>
                                        </TabsContent>
                                    )}

                                    {/* DECLARED TEAMS TAB */}
                                    {selectedEvent.declared_teams.length > 0 && (
                                        <TabsContent value="teams" className="pt-4 space-y-4 focus-visible:outline-none">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                                {selectedEvent.declared_teams.map((team) => (
                                                    <div
                                                        key={team.id}
                                                        className="p-3.5 rounded-xl border border-border/70 bg-card/60 flex items-center gap-3"
                                                    >
                                                        <span
                                                            className="size-4 rounded-full shrink-0 shadow-xs"
                                                            style={{ backgroundColor: team.color || '#3b82f6' }}
                                                        />
                                                        <div className="min-w-0">
                                                            <p className="font-bold text-sm truncate">{team.name}</p>
                                                            <p className="text-xs text-muted-foreground">
                                                                {team.code && `[${team.code}]`} {team.department ? `· ${team.department}` : ''}
                                                            </p>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </TabsContent>
                                    )}
                                </Tabs>
                            </div>

                            {/* Modal Footer */}
                            <div className="border-t border-border/70 p-4 bg-muted/20 flex flex-wrap items-center justify-between gap-3">
                                <span className="text-xs text-muted-foreground">
                                    {selectedEvent.sports.length} sports &amp; {selectedEvent.cultural_events.length} cultural categories
                                </span>
                                <div className="flex items-center gap-2">
                                    {selectedEvent.sports.length > 0 && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            asChild
                                            className="text-xs"
                                        >
                                            <Link
                                                href={tournamentShow.url({
                                                    event: selectedEvent.id,
                                                    sportEvent: selectedEvent.sports[0].id,
                                                })}
                                            >
                                                <Trophy className="size-3.5 mr-1 text-primary" />
                                                Tournament Workspace
                                            </Link>
                                        </Button>
                                    )}
                                    <Button
                                        variant="default"
                                        size="sm"
                                        onClick={() => setSelectedEvent(null)}
                                        className="text-xs"
                                    >
                                        Close
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
