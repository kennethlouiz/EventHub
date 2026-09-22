import { Head } from '@inertiajs/react';
import { AlertTriangle } from 'lucide-react';

import { showForEvent as eventAttendance } from '@/actions/App/Http/Controllers/Organization/AttendanceController';
import {
    index as eventsIndex,
    show,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import QrAttendancePanel from '@/components/attendance/qr-attendance-panel';
import type { SessionAttendance } from '@/components/attendance/qr-attendance-panel';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import { isEventCompleted } from '@/lib/event-registration';
import type { AttendanceSessionResource, BreadcrumbItem, EventResource } from '@/types';

interface EventAttendancePageProps {
    event: { data: EventResource };
    sessions: AttendanceSessionResource[];
    openSession: AttendanceSessionResource | null;
    selectedSessionId: number | null;
    registeredCount: number;
    sessionAttendances: SessionAttendance[];
}

export default function EventAttendancePage({
    event: eventProp,
    sessions,
    openSession,
    selectedSessionId,
    registeredCount,
    sessionAttendances,
}: EventAttendancePageProps) {
    const event = eventProp.data;
    const eventConcluded = isEventCompleted(event);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'QR Attendance', href: eventAttendance.url(event.id) },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · QR Attendance`} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    <div className="space-y-2">
                        <h3 className="text-lg font-semibold tracking-tight">
                            QR Attendance
                        </h3>
                        <p className="text-sm text-muted-foreground">
                            Open a session, then scan student QR codes for that
                            window only.
                        </p>
                        {eventConcluded && (
                            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs sm:text-sm text-amber-800 dark:text-amber-300">
                                <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                <span>This event has ended. QR attendance scanning and session controls are unavailable. Attendance records remain viewable.</span>
                            </div>
                        )}
                    </div>
                    <QrAttendancePanel
                        selectedEvent={event}
                        selectedEventId={event.id}
                        sessions={sessions}
                        openSession={openSession}
                        selectedSessionId={selectedSessionId}
                        registeredCount={registeredCount}
                        sessionAttendances={sessionAttendances}
                        sessionPageUrl={(sessionId) =>
                            eventAttendance.url(event.id, {
                                query: { session: sessionId },
                            })
                        }
                    />
                </div>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
