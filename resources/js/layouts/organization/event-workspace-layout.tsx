import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { PropsWithChildren } from 'react';

import { index as attendanceIndex } from '@/actions/App/Http/Controllers/Organization/AttendanceController';
import { edit as eventEdit, index as eventsIndex, show } from '@/actions/App/Http/Controllers/Organization/EventController';
import { showForEvent as eventParticipants } from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import { edit as registrationForm } from '@/actions/App/Http/Controllers/Organization/RegistrationFormController';
import {
    edit as sportsEdit,
    index as sportsIndex,
} from '@/actions/App/Http/Controllers/Organization/SportController';
import { index as tournamentIndex } from '@/actions/App/Http/Controllers/Organization/TournamentController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useCurrentUrl } from '@/hooks/use-current-url';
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
    href: string;
}

interface EventWorkspaceLayoutProps extends PropsWithChildren {
    event: EventResource;
}

export default function EventWorkspaceLayout({ event, children }: EventWorkspaceLayoutProps) {
    const { isCurrentUrl } = useCurrentUrl();
    const isCompetition = event.category === 'competition';

    const sidebarNavItems: EventWorkspaceNavItem[] = [
        {
            title: 'Overview',
            href: show.url(event.id),
        },
        {
            title: 'Participants',
            href: eventParticipants.url(event.id),
        },
        ...(event.attendance_required
            ? [
                  {
                      title: 'QR Attendance',
                      href: attendanceIndex.url({ query: { event: event.id } }),
                  },
              ]
            : []),
        {
            title: 'Registration Form',
            href: registrationForm.url(event.id),
        },
        ...(event.is_sport_event || (event.sport_events?.length ?? 0) > 0 || event.sport_event
            ? [
                  {
                      title: 'Tournament',
                      href: tournamentIndex.url(event.id),
                  },
              ]
            : []),
        {
            title: isCompetition ? 'Edit Competition' : 'Edit Event',
            href: isCompetition ? sportsEdit.url(event.id) : eventEdit.url(event.id),
        },
    ];

    return (
        <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
            <div className="flex flex-col gap-4 border-b border-sidebar-border pb-6">
                <div className="flex items-start gap-3">
                    <Button variant="ghost" size="icon" className="mt-0.5 shrink-0" asChild>
                        <Link href={isCompetition ? sportsIndex.url() : eventsIndex.url()}>
                            <ArrowLeft className="h-5 w-5" />
                        </Link>
                    </Button>
                    <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge className={STATUS_STYLES[event.status] ?? ''}>
                                <span className="capitalize">
                                    {event.status === 'completed' ? 'Completed' : event.status}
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
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:gap-10">
                <aside className="w-full shrink-0 lg:w-52">
                    <nav className="flex flex-col space-y-1" aria-label="Event sections">
                        {sidebarNavItems.map((item) => (
                            <Button
                                key={toUrl(item.href)}
                                size="sm"
                                variant="ghost"
                                asChild
                                className={cn('w-full justify-start', {
                                    'bg-muted': isCurrentUrl(item.href),
                                })}
                            >
                                <Link href={item.href}>{item.title}</Link>
                            </Button>
                        ))}
                    </nav>
                </aside>

                <Separator className="my-6 lg:hidden" />

                <div className="min-w-0 flex-1">{children}</div>
            </div>
        </div>
    );
}
