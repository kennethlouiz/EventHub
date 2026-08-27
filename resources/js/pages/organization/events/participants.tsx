import { Head, router } from '@inertiajs/react';
import { Banknote, CheckCircle2, ChevronDown, ChevronUp, Clock, Search, XCircle } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';

import { index as eventsIndex, show } from '@/actions/App/Http/Controllers/Organization/EventController';
import {
    showForEvent as eventParticipants,
    updatePayment,
} from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import LastActorNote from '@/components/last-actor-note';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import { isEventCompleted } from '@/lib/event-registration';
import type { BreadcrumbItem, EventResource, ParticipantResource } from '@/types';

interface EventParticipantsProps {
    event: { data: EventResource };
    participants: { data: ParticipantResource[] };
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function formatActivity(iso: string | null | undefined): string {
    if (!iso) {
        return 'No activity recorded';
    }

    const elapsedMinutes = Math.max(
        0,
        Math.floor((Date.now() - new Date(iso).getTime()) / 60000),
    );

    if (elapsedMinutes < 1) {
        return 'Last activity just now';
    }

    if (elapsedMinutes < 60) {
        return `Last activity ${elapsedMinutes}m ago`;
    }

    if (elapsedMinutes < 1440) {
        return `Last activity ${Math.floor(elapsedMinutes / 60)}h ago`;
    }

    return `Last activity ${Math.floor(elapsedMinutes / 1440)}d ago`;
}

export default function EventParticipants({ event: eventProp, participants }: EventParticipantsProps) {
    const event = eventProp.data;
    const concluded = isEventCompleted(event);
    const [search, setSearch] = useState('');
    const [expandedIds, setExpandedIds] = useState<number[]>([]);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'Participants', href: eventParticipants.url(event.id) },
    ];

    const filtered = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) {
            return participants.data;
        }

        return participants.data.filter((participant) => {
            return (
                participant.student.name.toLowerCase().includes(query) ||
                (participant.student.student_number ?? '').toLowerCase().includes(query)
            );
        });
    }, [participants.data, search]);

    const hasEventFee = event.fee != null && event.fee > 0;
    const hasAnyAnswers = participants.data.some((participant) => (participant.answers?.length ?? 0) > 0);
    const columnCount = (hasEventFee ? 7 : 6) + (hasAnyAnswers ? 1 : 0);

    const togglePayment = (participantId: number) => {
        router.patch(
            updatePayment.url({ event: event.id, registration: participantId }),
            {},
            { preserveScroll: true },
        );
    };

    const toggleExpanded = (participantId: number) => {
        setExpandedIds((current) =>
            current.includes(participantId)
                ? current.filter((id) => id !== participantId)
                : [...current, participantId],
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · Participants`} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    <div className="flex flex-col gap-1">
                        <h3 className="text-lg font-semibold tracking-tight">Participants</h3>
                        <p className="text-sm text-muted-foreground">
                            {participants.data.length} registered for this event
                        </p>
                    </div>

                    <div className="relative w-full sm:max-w-sm">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search names or ID..."
                            className="pl-8"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Student</TableHead>
                                    <TableHead>ID Number</TableHead>
                                    <TableHead>Department</TableHead>
                                    <TableHead>Reg. Date</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Activity</TableHead>
                                    {hasEventFee && <TableHead>Payment</TableHead>}
                                    {hasAnyAnswers && <TableHead className="w-[1%]">Answers</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filtered.map((participant) => {
                                    const answers = participant.answers ?? [];
                                    const isExpanded = expandedIds.includes(participant.id);

                                    return (
                                        <Fragment key={participant.id}>
                                            <TableRow>
                                                <TableCell>
                                                    <div className="flex items-center gap-3">
                                                        <Avatar className="h-8 w-8">
                                                            <AvatarImage src={participant.student.avatar ?? undefined} />
                                                            <AvatarFallback>
                                                                {participant.student.name.charAt(0)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="flex flex-col">
                                                            <span className="font-medium">{participant.student.name}</span>
                                                            <span className="text-xs text-muted-foreground">
                                                                {participant.student.email}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell>{participant.student.student_number ?? '—'}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">
                                                        {participant.student.department ?? 'N/A'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>{formatDate(participant.registered_at)}</TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-1.5">
                                                        {participant.has_attended ? (
                                                            <>
                                                                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                                                                <span className="text-green-600 dark:text-green-400">
                                                                    Attended
                                                                </span>
                                                            </>
                                                        ) : participant.status === 'cancelled' ? (
                                                            <>
                                                                <XCircle className="h-3.5 w-3.5 text-destructive" />
                                                                <span className="text-destructive">Cancelled</span>
                                                            </>
                                                        ) : participant.status === 'registered' ? (
                                                            <>
                                                                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                                                                <span className="text-green-600 dark:text-green-400">Registered</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Clock className="h-3.5 w-3.5 text-amber-500" />
                                                                <span className="capitalize text-amber-600 dark:text-amber-400">
                                                                    {participant.status}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="space-y-1 text-xs">
                                                        <p>{formatActivity(participant.last_activity_at)}</p>
                                                        {participant.attendance?.checked_in_at && (
                                                            <p className="text-muted-foreground">
                                                                Checked in {formatDate(participant.attendance.checked_in_at)}
                                                            </p>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                {hasEventFee && (
                                                    <TableCell>
                                                        <div className="flex items-center gap-2">
                                                            {participant.is_fee_paid ? (
                                                                <Badge className="bg-green-500 hover:bg-green-600">
                                                                    Paid
                                                                </Badge>
                                                            ) : (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-amber-300 text-amber-600"
                                                                >
                                                                    Unpaid
                                                                </Badge>
                                                            )}
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-8 px-2"
                                                                disabled={concluded}
                                                                onClick={() => togglePayment(participant.id)}
                                                            >
                                                                <Banknote className="mr-1 h-4 w-4" />
                                                                {participant.is_fee_paid ? 'Undo' : 'Mark Paid'}
                                                            </Button>
                                                            {participant.is_fee_paid && (
                                                                <LastActorNote actor={participant.last_actor} action="Payment marked" />
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                )}
                                                {hasAnyAnswers && (
                                                    <TableCell>
                                                        {answers.length > 0 ? (
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-8 px-2"
                                                                onClick={() => toggleExpanded(participant.id)}
                                                            >
                                                                {isExpanded ? (
                                                                    <ChevronUp className="mr-1 h-4 w-4" />
                                                                ) : (
                                                                    <ChevronDown className="mr-1 h-4 w-4" />
                                                                )}
                                                                {answers.length}
                                                            </Button>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">—</span>
                                                        )}
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                            {hasAnyAnswers && isExpanded && answers.length > 0 && (
                                                <TableRow>
                                                    <TableCell colSpan={columnCount} className="bg-muted/30">
                                                        <div className="space-y-3 py-2">
                                                            {answers.map((answer) => (
                                                                <div key={answer.question_id} className="space-y-1">
                                                                    <p className="text-xs font-medium text-muted-foreground">
                                                                        {answer.question_text}
                                                                    </p>
                                                                    <p className="text-sm">{answer.answer_text}</p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                        </Fragment>
                                    );
                                })}
                                {filtered.length === 0 && (
                                    <TableRow>
                                        <TableCell
                                            colSpan={columnCount}
                                            className="py-10 text-center text-muted-foreground"
                                        >
                                            No participants found for this event.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </div>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
