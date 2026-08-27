import { Head, Link } from '@inertiajs/react';
import { CalendarDays, Search, Users } from 'lucide-react';
import { useMemo, useState } from 'react';

import { showForEvent } from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource, StudentSummary } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Participants', href: '/organization/participants' },
];

const NO_COURSE_FILTER = '__no_course__';

interface ParticipantsProps {
    events: { data: EventResource[] };
    organizationDepartment: string | null;
    organizationStudents: { data: StudentSummary[] };
}

function formatDate(iso: string | null | undefined): string {
    if (!iso) {
        return '—';
    }
    return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function eventDate(event: EventResource): string {
    return formatDate(event.start_datetime);
}

export default function Participants({
    events,
    organizationDepartment,
    organizationStudents,
}: ParticipantsProps) {
    const [search, setSearch] = useState('');
    const [courseFilter, setCourseFilter] = useState('all');
    const [view, setView] = useState<'students' | 'events'>('students');

    const courseOptions = useMemo(() => {
        const options = new Map<string, string>();

        organizationStudents.data.forEach((student) => {
            const code = student.course_code || NO_COURSE_FILTER;
            const label = student.course_code || 'No course';

            if (!options.has(code)) {
                options.set(code, label);
            }
        });

        return Array.from(options.entries()).sort(([, firstLabel], [, secondLabel]) =>
            firstLabel.localeCompare(secondLabel),
        );
    }, [organizationStudents.data]);

    const filteredStudents = useMemo(() => {
        const query = search.trim().toLowerCase();

        return organizationStudents.data.filter((student) => {
            const matchesSearch = !query || (
                student.name.toLowerCase().includes(query) ||
                (student.student_number ?? '').toLowerCase().includes(query) ||
                (student.course_search ?? student.course ?? '').toLowerCase().includes(query)
            );

            const matchesCourse = courseFilter === 'all' ||
                (courseFilter === NO_COURSE_FILTER ? !student.course_code : student.course_code === courseFilter);

            return matchesSearch && matchesCourse;
        });
    }, [courseFilter, organizationStudents.data, search]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Participants" />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="space-y-1">
                    <h2 className="text-2xl font-bold tracking-tight">Participants</h2>
                    <p className="text-muted-foreground">
                        Browse students in your department or open an event to
                        manage its participants.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2 border-b">
                    {[
                        ['students', 'Department students'],
                        ['events', 'Event participants'],
                    ].map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            className={`border-b-2 px-3 py-2 text-sm font-medium ${
                                view === value
                                    ? 'border-primary text-foreground'
                                    : 'border-transparent text-muted-foreground'
                            }`}
                            onClick={() => {
                                setView(value as 'students' | 'events');
                                setSearch('');
                                setCourseFilter('all');
                            }}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {view === 'students' ? (
                    <section className="space-y-6">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h3 className="font-semibold">
                                    Students under {organizationDepartment ?? 'your department'}
                                </h3>
                                <p className="text-sm text-muted-foreground">
                                    {filteredStudents.length} student{filteredStudents.length === 1 ? '' : 's'}
                                </p>
                            </div>
                            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                                <div className="relative w-full sm:w-64">
                                    <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search students..."
                                        className="pl-8"
                                        value={search}
                                        onChange={(event) => setSearch(event.target.value)}
                                    />
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-muted-foreground">Course</span>
                                    <Select value={courseFilter} onValueChange={setCourseFilter}>
                                        <SelectTrigger className="w-full sm:w-40">
                                            <SelectValue placeholder="All courses" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All courses</SelectItem>
                                            {courseOptions.map(([value, label]) => (
                                                <SelectItem key={value} value={value}>
                                                    {label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </div>
                        <Card>
                            <CardHeader className="px-4 py-3">
                                <CardTitle className="flex items-center justify-between text-base">
                                    <span>{organizationDepartment ?? 'Department students'}</span>
                                    <Badge variant="secondary">{filteredStudents.length}</Badge>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="pl-4">Student</TableHead>
                                                <TableHead>ID Number</TableHead>
                                                <TableHead>Course</TableHead>
                                                <TableHead>Year & Section</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredStudents.map((student) => (
                                                <TableRow key={student.id}>
                                                    <TableCell className="py-2 pl-4">
                                                        <div className="flex min-w-52 items-center gap-2.5">
                                                            <Avatar className="size-7 shrink-0">
                                                                <AvatarImage src={student.avatar ?? undefined} />
                                                                <AvatarFallback className="text-xs">{student.name.charAt(0)}</AvatarFallback>
                                                            </Avatar>
                                                            <span className="truncate font-medium">{student.name}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="whitespace-nowrap py-2 text-sm text-muted-foreground">
                                                        {student.student_number ?? 'No student number'}
                                                    </TableCell>
                                                    <TableCell className="whitespace-nowrap py-2 text-sm text-muted-foreground">
                                                        <span title={student.course_name ?? undefined}>
                                                            {student.course_code ?? 'No course'}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="whitespace-nowrap py-2 text-sm text-muted-foreground">
                                                        {[student.year_level, student.section].filter(Boolean).join(' · ') || 'Not provided'}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                            {filteredStudents.length === 0 && (
                                                <TableRow>
                                                    <TableCell colSpan={4} className="py-12 text-center text-muted-foreground">
                                                        No students match the current filters.
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    </section>
                ) : (
                    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {events.data.map((event) => (
                            <Link key={event.id} href={showForEvent.url(event.id)} className="group">
                                <Card className="h-full transition-colors group-hover:border-primary/50">
                                    <CardHeader>
                                        <CardTitle className="flex items-start justify-between gap-3 text-base">
                                            <span>{event.title}</span>
                                            <Badge variant="outline" className="capitalize">{event.status}</Badge>
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-3 text-sm text-muted-foreground">
                                        <div className="flex items-center gap-2"><CalendarDays className="size-4" />{eventDate(event)}</div>
                                        <div className="flex items-center gap-2"><Users className="size-4" />{event.registrations_count ?? 0} participants</div>
                                        <p className="font-medium text-foreground">View participants and statuses →</p>
                                    </CardContent>
                                </Card>
                            </Link>
                        ))}
                        {events.data.length === 0 && (
                            <Card className="md:col-span-2 xl:col-span-3"><CardContent className="py-12 text-center text-muted-foreground">No accessible events found.</CardContent></Card>
                        )}
                    </section>
                )}
            </div>
        </AppLayout>
    );
}
