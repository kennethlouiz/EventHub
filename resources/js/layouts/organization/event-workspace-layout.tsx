import { Link, router } from '@inertiajs/react';
import { ArrowLeft, ExternalLink, LockKeyhole, Share2 } from 'lucide-react';
import { useState, useMemo } from 'react';
import type { PropsWithChildren } from 'react';
import { toast } from 'sonner';

import { showForEvent as eventAttendance } from '@/actions/App/Http/Controllers/Organization/AttendanceController';
import { edit as certificateTemplate } from '@/actions/App/Http/Controllers/Organization/CertificateTemplateController';
import { showForEvent as evaluationResponses } from '@/actions/App/Http/Controllers/Organization/EvaluationController';
import { edit as evaluationForm } from '@/actions/App/Http/Controllers/Organization/EvaluationFormController';
import { index as announcementsIndex } from '@/actions/App/Http/Controllers/Organization/EventAnnouncementController';
import {
    edit as eventEdit,
    index as eventsIndex,
    show,
    toggleRegistration,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import { showForEvent as eventParticipants } from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import { edit as receiptTemplate } from '@/actions/App/Http/Controllers/Organization/ReceiptTemplateController';
import { edit as registrationForm } from '@/actions/App/Http/Controllers/Organization/RegistrationFormController';
import { show as registrationResponses } from '@/actions/App/Http/Controllers/Organization/RegistrationResponseController';
import {
    competitionDetails,
    edit as sportsEdit,
    index as sportsIndex,
} from '@/actions/App/Http/Controllers/Organization/SportController';
import { index as tournament } from '@/actions/App/Http/Controllers/Organization/TournamentController';
import { CompetitionCategoriesModal } from '@/components/competition/competition-categories-modal';
import { CompetitionResultsActions } from '@/components/competition/competition-results-actions';
import type {
    CompetitionEventCard,
    SportSubEvent,
    CulturalSubEvent,
} from '@/components/competition/competition-categories-modal';
import { GamesStartSummary } from '@/components/competition/games-start-summary';
import { EventSectionNav } from '@/components/events/event-section-nav';
import LastActorNote from '@/components/last-actor-note';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useOfficerAccess } from '@/hooks/use-officer-access';
import { isEventCompleted } from '@/lib/event-registration';
import { eventWorkspaceSections } from '@/lib/event-workspace-sections';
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
    restricted?: boolean;
}

interface EventWorkspaceLayoutProps extends PropsWithChildren {
    event: EventResource;
}

/**
 * Provide event-scoped navigation and registration actions for a managed workspace.
 *
 * Legacy and multi-category competition payloads both determine available tabs.
 * Duty filtering controls visibility only; backend routes enforce every action.
 */
export default function EventWorkspaceLayout({
    event,
    children,
}: EventWorkspaceLayoutProps) {
    const { isCurrentUrl, currentUrl } = useCurrentUrl();
    const { can, tabDuty, isOfficer } = useOfficerAccess();
    const isCompetition =
        event.category === 'competition' ||
        Boolean(event.is_sport_event) ||
        (event.sport_events?.length ?? 0) > 0 ||
        Boolean(event.sport_event) ||
        (event.cultural_events?.length ?? 0) > 0 ||
        Boolean(event.cultural_event);
    const concluded = isEventCompleted(event);

    const [isTogglingRegistration, setIsTogglingRegistration] = useState(false);
    const acceptsRegistrations = event.accepts_registrations !== false;

    const handleCopyLink = () => {
        const publicUrl = event.share_url;

        if (navigator?.clipboard?.writeText) {
            navigator.clipboard
                .writeText(publicUrl)
                .then(() => {
                    toast.success('Direct event link copied to clipboard!');
                })
                .catch(() => {
                    toast.info(`Event link: ${publicUrl}`);
                });
        }
    };

    const handleToggleRegistration = () => {
        setIsTogglingRegistration(true);
        router.patch(
            toggleRegistration.url(event.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsTogglingRegistration(false);
                },
            },
        );
    };

    const [isCompetitionModalOpen, setIsCompetitionModalOpen] = useState(false);
    const [competitionModalData, setCompetitionModalData] =
        useState<CompetitionEventCard | null>(null);
    const [isLoadingCompetitionData, setIsLoadingCompetitionData] =
        useState(false);

    const handleOpenCompetitionModal = () => {
        if (!can(tabDuty('Competition'))) {
            router.visit(tournament.url(event.id));
            return;
        }
        setIsCompetitionModalOpen(true);
        if (!isLoadingCompetitionData) {
            setIsLoadingCompetitionData(true);
            fetch(competitionDetails.url(event.id), {
                headers: {
                    Accept: 'application/json',
                },
            })
                .then((res) => {
                    if (!res.ok)
                        throw new Error('Failed to load competition details');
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

        const sportsList: SportSubEvent[] = (event.sport_events ?? []).map(
            (se, idx) => ({
                id: se.id ?? idx + 1,
                sport_type: se.sport_type,
                format: se.format,
                bracket_format: (se.bracket_format as string | null) ?? null,
                sport_venue: se.sport_venue ?? null,
                match_duration_minutes: se.match_duration_minutes,
                teams_count: se.teams_count ?? 0,
                matches_count: se.matches_count ?? 0,
                completed_matches_count: 0,
            }),
        );

        const culturalList: CulturalSubEvent[] = (
            event.cultural_events ?? []
        ).map((ce, idx) => ({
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
            competition_kind:
                (event.competition_kind as string) ?? 'sports_and_cultural',
            start_datetime: event.start_datetime ?? null,
            end_datetime: event.end_datetime ?? null,
            games_start_date: event.games_start_date,
            effective_games_start_date: event.effective_games_start_date,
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

    const sections = eventWorkspaceSections({
        currentUrl,
        status: event.status,
        urls: {
            registrationForm: registrationForm.url(event.id),
            registrationResponses: registrationResponses.url(event.id),
            evaluationForm: evaluationForm.url(event.id),
            evaluationResponses: evaluationResponses.url(event.id),
        },
        access: {
            registrationForm: can(tabDuty('Registration Form')),
            registrationResponses: can(tabDuty('Registration Responses')),
            evaluation: can(tabDuty('Evaluation')),
        },
    });
    const navItems: EventWorkspaceNavItem[] = [
        {
            title: 'Overview',
            href: show.url(event.id),
        },
        sections.registration,
        {
            title: 'Participants',
            href: eventParticipants.url(event.id),
        },
        ...(!isOfficer
            ? [
                  {
                      title: 'Receipt Template',
                      href: receiptTemplate.url(event.id),
                  },
              ]
            : []),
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
                  sections.evaluation,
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
            restricted: isCompetition
                ? !(can('events') || (!concluded && can('sports')))
                : !can('events'),
        },
    ];

    return (
        <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
            <div className="flex flex-col gap-4 border-b border-border pb-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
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
                                    className={
                                        STATUS_STYLES[event.status] ?? ''
                                    }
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
                                {event.verification_status && (
                                    <Badge variant="outline" className="capitalize">
                                        {event.verification_status.replaceAll('_', ' ')}
                                    </Badge>
                                )}
                                {!concluded && (
                                    <Badge
                                        variant="outline"
                                        className={cn(
                                            'text-xs font-medium',
                                            acceptsRegistrations
                                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
                                        )}
                                    >
                                        {acceptsRegistrations
                                            ? 'Registrations Open'
                                            : 'Registrations Paused'}
                                    </Badge>
                                )}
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
                                <p className="mt-1 text-xs text-muted-foreground"><GamesStartSummary event={event} /></p>
                                <LastActorNote actor={event.last_actor} />
                            </div>
                        </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 self-start">
                        {!concluded && (
                            <div className="inline-flex items-center gap-2.5 rounded-lg border border-border bg-background/50 px-3 py-1.5">
                                <span className="text-xs font-medium text-muted-foreground">
                                    Registration
                                </span>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-label="Accept registrations"
                                    aria-checked={acceptsRegistrations}
                                    aria-busy={isTogglingRegistration}
                                    title={
                                        !can(tabDuty('Registration Form'))
                                            ? 'Not assigned: Registration Form'
                                            : 'Accept registrations'
                                    }
                                    onClick={handleToggleRegistration}
                                    disabled={
                                        isTogglingRegistration ||
                                        !can(tabDuty('Registration Form'))
                                    }
                                    className={cn(
                                        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
                                        acceptsRegistrations
                                            ? 'bg-emerald-500'
                                            : 'bg-amber-500/70',
                                    )}
                                >
                                    <span
                                        className={cn(
                                            'pointer-events-none inline-block h-5 w-5 rounded-full bg-background shadow-md transition-transform',
                                            acceptsRegistrations
                                                ? 'translate-x-5'
                                                : 'translate-x-0',
                                        )}
                                    />
                                </button>
                                <span
                                    className={cn(
                                        'min-w-11 text-xs font-semibold',
                                        acceptsRegistrations
                                            ? 'text-emerald-700 dark:text-emerald-400'
                                            : 'text-amber-700 dark:text-amber-300',
                                    )}
                                >
                                    {acceptsRegistrations ? 'Open' : 'Paused'}
                                </span>
                            </div>
                        )}
                        <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            onClick={handleCopyLink}
                            className="gap-1.5"
                        >
                            <Share2 className="h-4 w-4" />
                            Share Link
                        </Button>
                        <CompetitionResultsActions url={event.public_results_url} />
                        <Button
                            variant="ghost"
                            size="icon"
                            asChild
                            title="View public event page"
                        >
                            <a
                                href={event.share_url}
                                target="_blank"
                                rel="noreferrer"
                            >
                                <ExternalLink className="h-4 w-4" />
                            </a>
                        </Button>
                    </div>
                </div>
                {concluded && (
                    <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
                        <p className="font-medium">This event has concluded.</p>
                        <p className="text-muted-foreground">
                            {isCompetition
                                ? 'You can still manage matchups and record competition results.'
                                : 'Details remain viewable. You can postpone, move, or extend the schedule.'}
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
                            const active =
                                item.isActive ??
                                (item.href ? isCurrentUrl(item.href) : false);
                            const restricted =
                                item.restricted ??
                                !can(
                                    tabDuty(
                                        item.title === 'Reschedule' &&
                                            isCompetition
                                            ? 'Edit Competition'
                                            : item.title,
                                    ),
                                );

                            if (item.onClick) {
                                return (
                                    <Button
                                        key={item.title}
                                        size="sm"
                                        variant="ghost"
                                        type="button"
                                        onClick={item.onClick}
                                        title={
                                            restricted
                                                ? item.title + ' — Not assigned'
                                                : undefined
                                        }
                                        className={cn(
                                            'h-9 shrink-0 cursor-pointer rounded-none border-b-2 border-transparent px-3 whitespace-nowrap transition-colors',
                                            {
                                                'border-primary bg-muted font-semibold':
                                                    active,
                                            },
                                        )}
                                    >
                                        {restricted && (
                                            <LockKeyhole
                                                className="size-3.5 text-muted-foreground"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {item.title}
                                        {restricted && (
                                            <span className="sr-only">
                                                {' '}
                                                — Not assigned
                                            </span>
                                        )}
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
                                        aria-current={
                                            active ? 'page' : undefined
                                        }
                                        title={
                                            restricted
                                                ? item.title + ' — Not assigned'
                                                : undefined
                                        }
                                    >
                                        {restricted && (
                                            <LockKeyhole
                                                className="size-3.5 text-muted-foreground"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {item.title}
                                        {restricted && (
                                            <span className="sr-only">
                                                {' '}
                                                — Not assigned
                                            </span>
                                        )}
                                    </Link>
                                </Button>
                            );
                        })}
                    </div>
                </nav>
                {sections.section && (
                    <EventSectionNav
                        section={sections.section}
                        links={sections.innerLinks}
                    />
                )}
                <div className="min-w-0">{children}</div>
            </div>

            {isCompetition && (
                <CompetitionCategoriesModal
                    open={isCompetitionModalOpen}
                    onOpenChange={setIsCompetitionModalOpen}
                    competition={activeCompetitionData}
                    onTeamAvatarUpdated={(eventId, team) => {
                        setCompetitionModalData((current) => current?.id === eventId ? {
                            ...current,
                            declared_teams: current.declared_teams.map((item) => item.id === team.id ? team : item),
                        } : current);
                        router.reload({ only: ['teams', 'matches', 'standings', 'sportRankings', 'overallDepartmentStandings', 'declaredTeams'] });
                    }}
                    isLoading={
                        isLoadingCompetitionData && !competitionModalData
                    }
                />
            )}
        </div>
    );
}
