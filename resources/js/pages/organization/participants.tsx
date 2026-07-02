import { Head, router } from '@inertiajs/react';
import { Search, CheckCircle2, XCircle, Clock, Banknote } from 'lucide-react';
import { useMemo, useState } from 'react';

import { index as participantsIndex, updatePayment } from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource, ParticipantResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Events', href: '/organization/events' },
    { title: 'Participants', href: '/organization/participants' },
];

interface ParticipantsProps {
    events: { data: EventResource[] };
    selectedEventId: number | null;
    participants: { data: ParticipantResource[] };
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return '—';
    }
    return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export default function Participants({ events, selectedEventId, participants }: ParticipantsProps) {
    const [search, setSearch] = useState('');

    const selectedEvent = useMemo(
        () => events.data.find((event) => event.id === selectedEventId) ?? null,
        [events.data, selectedEventId],
    );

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

    const handleEventChange = (value: string) => {
        router.get(participantsIndex.url({ query: { event: value } }), {}, { preserveState: true, preserveScroll: true });
    };

    const hasEventFee = selectedEvent?.fee != null && selectedEvent.fee > 0;

    const togglePayment = (participantId: number) => {
        if (!selectedEventId) {
            return;
        }

        router.patch(
            updatePayment.url({ event: selectedEventId, registration: participantId }),
            {},
            { preserveScroll: true },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Event Participants" />
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col gap-1">
                    <h2 className="text-2xl font-bold tracking-tight">Event Participants</h2>
                    <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="font-medium text-foreground">{selectedEvent?.title ?? 'No event selected'}</span>
                        <span>•</span>
                        <span>{participants.data.length} Participants</span>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="relative flex-1 w-full sm:max-w-sm">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search names or ID..."
                            className="pl-8"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
                        <Select value={selectedEventId ? String(selectedEventId) : undefined} onValueChange={handleEventChange}>
                            <SelectTrigger className="w-full sm:w-[260px]">
                                <SelectValue placeholder="Select an event" />
                            </SelectTrigger>
                            <SelectContent>
                                {events.data.map((event) => (
                                    <SelectItem key={event.id} value={String(event.id)}>
                                        {event.title}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="rounded-xl border border-sidebar-border/70 bg-card overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Student</TableHead>
                                <TableHead>ID Number</TableHead>
                                <TableHead>Department</TableHead>
                                <TableHead>Reg. Date</TableHead>
                                <TableHead>Status</TableHead>
                                {hasEventFee && <TableHead>Payment</TableHead>}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filtered.map((participant) => (
                                <TableRow key={participant.id}>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <Avatar className="h-8 w-8">
                                                <AvatarImage src={participant.student.avatar ?? undefined} />
                                                <AvatarFallback>{participant.student.name.charAt(0)}</AvatarFallback>
                                            </Avatar>
                                            <div className="flex flex-col">
                                                <span className="font-medium">{participant.student.name}</span>
                                                <span className="text-xs text-muted-foreground">{participant.student.email}</span>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>{participant.student.student_number ?? '—'}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{participant.student.department ?? 'N/A'}</Badge>
                                    </TableCell>
                                    <TableCell>{formatDate(participant.registered_at)}</TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-1.5">
                                            {participant.has_attended ? (
                                                <>
                                                    <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                                                    <span className="text-green-600 dark:text-green-400">Attended</span>
                                                </>
                                            ) : participant.status === 'cancelled' ? (
                                                <>
                                                    <XCircle className="h-3.5 w-3.5 text-destructive" />
                                                    <span className="text-destructive">Cancelled</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Clock className="h-3.5 w-3.5 text-amber-500" />
                                                    <span className="text-amber-600 dark:text-amber-400 capitalize">{participant.status}</span>
                                                </>
                                            )}
                                        </div>
                                    </TableCell>
                                    {hasEventFee && (
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                {participant.is_fee_paid ? (
                                                    <Badge className="bg-green-500 hover:bg-green-600">Paid</Badge>
                                                ) : (
                                                    <Badge variant="outline" className="text-amber-600 border-amber-300">
                                                        Unpaid
                                                    </Badge>
                                                )}
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-8 px-2"
                                                    onClick={() => togglePayment(participant.id)}
                                                >
                                                    <Banknote className="h-4 w-4 mr-1" />
                                                    {participant.is_fee_paid ? 'Undo' : 'Mark Paid'}
                                                </Button>
                                            </div>
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))}
                            {filtered.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={hasEventFee ? 6 : 5} className="text-center text-muted-foreground py-10">
                                        {events.data.length === 0
                                            ? 'Create an event to start tracking participants.'
                                            : 'No participants found for this event.'}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </AppLayout>
    );
}
