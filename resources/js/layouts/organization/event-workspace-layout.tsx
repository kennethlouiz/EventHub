import { useState, useMemo, type PropsWithChildren } from 'react';
import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import { showForEvent as eventAttendance } from '@/actions/App/Http/Controllers/Organization/AttendanceController';
import { edit as certificateTemplate } from '@/actions/App/Http/Controllers/Organization/CertificateTemplateController';
import { edit as evaluationForm } from '@/actions/App/Http/Controllers/Organization/EvaluationFormController';
import { index as announcementsIndex } from '@/actions/App/Http/Controllers/Organization/EventAnnouncementController';
import {
    edit as eventEdit,
    index as eventsIndex,
    show,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import { showForEvent as eventParticipants } from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import { edit as registrationForm } from '@/actions/App/Http/Controllers/Organization/RegistrationFormController';
import {
    edit as sportsEdit,
    index as sportsIndex,
} from '@/actions/App/Http/Controllers/Organization/SportController';
import {
    CompetitionCategoriesModal,
    type CompetitionEventCard,
    type SportSubEvent,
    type CulturalSubEvent,
} from '@/components/competition/competition-categories-modal';
import LastActorNote from '@/components/last-actor-note';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { isEventCompleted } from '@/lib/event-registration';
import { cn, toUrl } from '@/lib/utils';
import type { EventResource } from '@/types';

const STATUS_STYLES: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground',
    published: 'bg-blue-500/90 text-white border-none',
    ongoing: 'bg-green-500/90 text-white border-none',
    completed: 'bg-slate-500/90 text-white border-none',
    cancelled: 'bg-destructive text-destructive-foreground border-none',
};

interface EventWorkspaceNavItem {
    title: string;
    href?: string;
    onClick?: () => void;
    isActive?: boolean;
}

interface EventWorkspaceLayoutProps extends PropsWithChildren {
    event: EventResource;
}

export default function EventWorkspaceLayout({
    event,
    children,
}: EventWorkspaceLayoutProps) {
    const { isCurrentUrl } = useCurrentUrl();
    const isCompetition =
        event.category === 'competition' ||
        Boolean(event.is_sport_event) ||
        (event.sport_events?.length ?? 0) > 0 ||
        Boolean(event.sport_event) ||
        (event.cultural_events?.length ?? 0) > 0 ||
        Boolean(event.cultural_event);
    const concluded = isEventCompleted(event);

    const [isCompetitionModalOpen, setIsCompetitionModalOpen] = useState(false);
    const [competitionModalData, setCompetitionModalData] = useState<CompetitionEventCard | null>(null);
    const [isLoadingCompetitionData, setIsLoadingCompetitionData] = useState(false);

    const handleOpenCompetitionModal = () => {
        setIsCompetitionModalOpen(true);
        if (!competitionModalData && !isLoadingCompetitionData) {
            setIsLoadingCompetitionData(true);
            fetch(`/organization/events/${event.id}/competition-details`, {
                headers: {
                    Accept: 'application/json',
                },
            })
                .then((res) => {
                    if (!res.ok) throw new Error('Failed to load competition details');
                    return res.json();
                })
                .then((data: CompetitionEventCard) => {
                    setCompetitionModalData(data);
                })
                .catch((err) => {
                    console.error('Failed to fetch competition details:', err);
                })
                .finally(() => {
                    setIsLoadingCompetitionData(false);
                });
        }
    };

    const activeCompetitionData = useMemo<CompetitionEventCard>(() => {
        if (competitionModalData) return competitionModalData;

        const sportsList: SportSubEvent[] = (event.sport_events ?? []).map((se, idx) => ({
            id: se.id ?? idx + 1,
            sport_type: se.sport_type,
            format: se.format,
            bracket_format: (se.bracket_format as string | null) ?? null,
            sport_venue: se.sport_venue ?? null,
            match_duration_minutes: se.match_duration_minutes,
            teams_count: se.teams_count ?? 0,
            matches_count: se.matches_count ?? 0,
            completed_matches_count: 0,
        }));

        const culturalList: CulturalSubEvent[] = (event.cultural_events ?? []).map((ce, idx) => ({
            id: ce.id ?? idx + 1,
            cultural_type: ce.cultural_type,
            venue: ce.venue ?? null,
            schedule: ce.schedule ?? null,
            entries_count: ce.entries?.length ?? 0,
        }));

        return {
            id: event.id,
            title: event.title,
            description: event.description ?? null,
            status: event.status,
            venue: event.venue ?? null,
            competition_kind: (event.competition_kind as string) ?? 'sports_and_cultural',
            start_datetime: event.start_datetime ?? null,
            end_datetime: event.end_datetime ?? null,
            declared_teams: [],
            sports: sportsList,
            cultural_events: culturalList,
            stats: {
                sports_count: sportsList.length,
                cultural_count: culturalList.length,
                teams_count: 0,
                matches_count: 0,
                completed_matches_count: 0,
                progress_percent: 0,
            },
        };
    }, [competitionModalData, event]);

    const navItems: EventWorkspaceNavItem[] = [
        {
            title: 'Overview',
            href: show.url(event.id),
        },
        {
            title: 'Registration Form',
            href: registrationForm.url(event.id),
        },
        {
            title: 'Participants',
            href: eventParticipants.url(event.id),
        },
        {
            title: 'Announcements',
            href: announcementsIndex.url(event.id),
        },
        ...(event.attendance_required
            ? [
                  {
                      title: 'QR Attendance',
                      href: eventAttendance.url(event.id),
                  },
              ]
            : []),
        ...(['published', 'ongoing', 'completed'].includes(event.status)
            ? [
                  {
                      title: 'Evaluation Form',
                      href: evaluationForm.url(event.id),
                  },
                  {
                      title: 'Certificate',
                      href: certificateTemplate.url(event.id),
                  },
              ]
            : []),
        ...(isCompetition
            ? [
                  {
                      title: 'Competition',
                      onClick: handleOpenCompetitionModal,
                      isActive: isCompetitionModalOpen,
                  },
              ]
            : []),
        {
            title: concluded
                ? 'Reschedule'
                : isCompetition
                  ? 'Edit Competition'
                  : 'Edit Event',
            href: isCompetition
                ? sportsEdit.url(event.id)
                : eventEdit.url(event.id),
        },
    ];

    return (
        <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
            <div className="flex flex-col gap-4 border-b border-border pb-6">
                <div className="flex items-start gap-3">
                    <Button
                        variant="ghost"
                        size="icon"
                        className="mt-0.5 shrink-0"
                        asChild
                    >
                        <Link
                            href={
                                isCompetition
                                    ? sportsIndex.url()
                                    : eventsIndex.url()
                            }
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </Link>
                    </Button>
                    <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                className={STATUS_STYLES[event.status] ?? ''}
                            >
                                <span className="capitalize">
                                    {event.status === 'completed'
                                        ? 'Completed'
                                        : event.status}
                                </span>
                            </Badge>
                            <Badge variant="outline" className="capitalize">
                                {event.category_label ?? event.category}
                            </Badge>
                        </div>
                        <div>
                            <h2 className="truncate text-2xl font-bold tracking-tight md:text-3xl">
                                {event.title}
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {isCompetition
                                    ? 'Competition details and management'
                                    : 'Event details and management'}
                            </p>
                            <LastActorNote actor={event.last_actor} />
                        </div>
                    </div>
                </div>
                {concluded && (
                    <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
                        <p className="font-medium">This event has concluded.</p>
                        <p className="text-muted-foreground">
                            Details remain viewable. You can postpone, move, or
                            extend the schedule.
                        </p>
                    </div>
                )}
            </div>

            <div className="space-y-6">
                <nav
                    aria-label="Event sections"
                    className="sticky top-16 z-10 -mx-4 border-b border-border bg-background/95 px-4 backdrop-blur-sm md:-mx-8 md:px-8"
                >
                    <div className="flex flex-nowrap items-center gap-1 overflow-x-auto py-1 [scrollbar-width:thin]">
                        {navItems.map((item) => {
                            const active = item.isActive ?? (item.href ? isCurrentUrl(item.href) : false);

                            if (item.onClick) {
                                return (
                                    <Button
                                        key={item.title}
                                        size="sm"
                                        variant="ghost"
                                        type="button"
                                        onClick={item.onClick}
                                        className={cn(
                                            'h-9 shrink-0 rounded-none border-b-2 border-transparent px-3 whitespace-nowrap cursor-pointer transition-colors',
                                            {
                                                'border-primary bg-muted font-semibold': active,
                                            },
                                        )}
                                    >
                                        {item.title}
                                    </Button>
                                );
                            }

                            return (
                                <Button
                                    key={toUrl(item.href!)}
                                    size="sm"
                                    variant="ghost"
                                    asChild
                                    className={cn(
                                        'h-9 shrink-0 rounded-none border-b-2 border-transparent px-3 whitespace-nowrap',
                                        {
                                            'border-primary bg-muted': active,
                                        },
                                    )}
                                >
                                    <Link
                                        href={item.href!}
                                        aria-current={active ? 'page' : undefined}
                                    >
                                        {item.title}
                                    </Link>
                                </Button>
                            );
                        })}
                    </div>
                </nav>

                <div className="min-w-0">{children}</div>
            </div>

            {isCompetition && (
                <CompetitionCategoriesModal
                    open={isCompetitionModalOpen}
                    onOpenChange={setIsCompetitionModalOpen}
                    competition={activeCompetitionData}
                    isLoading={isLoadingCompetitionData && !competitionModalData}
                />
            )}
        </div>
    );
}
