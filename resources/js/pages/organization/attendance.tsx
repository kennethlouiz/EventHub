import { Head, router } from '@inertiajs/react';

import { index as attendanceIndex } from '@/actions/App/Http/Controllers/Organization/AttendanceController';
import QrAttendancePanel from '@/components/attendance/qr-attendance-panel';
import type { SessionAttendance } from '@/components/attendance/qr-attendance-panel';
import {
    Card,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { isEventCompleted } from '@/lib/event-registration';
import type { AttendanceSessionResource, BreadcrumbItem, EventResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'QR Attendance', href: '/organization/attendance' },
];

interface AttendanceEventOption {
    id: number;
    title: string;
    status: string;
}

interface AttendancePageProps {
    events: AttendanceEventOption[];
    selectedEventId: number | null;
    selectedEvent: EventResource | null;
    sessions: AttendanceSessionResource[];
    openSession: AttendanceSessionResource | null;
    selectedSessionId: number | null;
    registeredCount: number;
    sessionAttendances: SessionAttendance[];
}

export default function Attendance({
    events,
    selectedEventId,
    selectedEvent,
    sessions,
    openSession,
    selectedSessionId,
    registeredCount,
    sessionAttendances,
}: AttendancePageProps) {
    const eventConcluded = selectedEvent ? isEventCompleted(selectedEvent) : false;

    const selectEvent = (eventId: string) => {
        router.get(
            attendanceIndex.url({ query: { event: eventId } }),
            {},
            { preserveScroll: true },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="QR Attendance" />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-2xl font-bold tracking-tight">
                            QR Attendance
                        </h2>
                        <p className="text-muted-foreground">
                            Open a session, then scan student QR codes for that
                            window only.
                        </p>
                        {eventConcluded && (
                            <p className="text-sm text-muted-foreground">
                                This event has concluded. Attendance records remain
                                viewable.
                            </p>
                        )}
                    </div>
                    <div className="flex w-full flex-col gap-1.5 md:w-80">
                        <Label className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                            Event
                        </Label>
                        <Select
                            value={
                                selectedEventId
                                    ? String(selectedEventId)
                                    : undefined
                            }
                            onValueChange={selectEvent}
                            disabled={events.length === 0}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Select an event with attendance" />
                            </SelectTrigger>
                            <SelectContent>
                                {events.map((event) => (
                                    <SelectItem
                                        key={event.id}
                                        value={String(event.id)}
                                    >
                                        {event.title}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {events.length === 0 ? (
                    <Card>
                        <CardHeader>
                            <CardTitle>No attendance events</CardTitle>
                            <CardDescription>
                                Enable “Attendance is required” on an event or
                                competition to manage QR sessions here.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                ) : (
                    <QrAttendancePanel
                        selectedEvent={selectedEvent}
                        selectedEventId={selectedEventId}
                        sessions={sessions}
                        openSession={openSession}
                        selectedSessionId={selectedSessionId}
                        registeredCount={registeredCount}
                        sessionAttendances={sessionAttendances}
                        sessionPageUrl={(sessionId) =>
                            attendanceIndex.url({
                                query: {
                                    event: selectedEventId!,
                                    session: sessionId,
                                },
                            })
                        }
                    />
                )}
            </div>
        </AppLayout>
    );
}
