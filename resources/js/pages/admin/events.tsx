import { Head, Link, router } from '@inertiajs/react';
import {
    CalendarDays,
    Search,
    MoreHorizontal,
    XCircle,
    Clock,
    CheckCircle2,
    Star,
    Users,
    Building2,
    Calendar,
    Trash2,
    Eye,
    X,
    MapPin,
    ExternalLink,
    ArrowUpDown,
    ArrowUp,
    ArrowDown,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Download,
    RotateCcw,
    GraduationCap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { update as updateEvent, destroy as destroyEvent } from '@/actions/App/Http/Controllers/Admin/EventController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getDepartmentColors } from '@/config/department-colors';
import { useAcademicCatalog } from '@/hooks/use-academic-catalog';
import AppLayout from '@/layouts/app-layout';
import { formatEventSchedule, formatEventScheduleDetails } from '@/lib/event-datetime';
import type { BreadcrumbItem, EventResource, PaginatedResponse } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Events', href: '/admin/events' },
];

interface EventsProps {
    events: PaginatedResponse<EventResource>;
    stats: { total: number; ongoing: number; completed: number; cancelled: number };
    departmentCounts: Record<string, number>;
    institutionalCount: number;
    unassignedCount: number;
    filters: {
        search: string;
        status?: string;
        category?: string;
        department?: string;
        per_page?: number;
        sort_by?: string;
        sort_direction?: 'asc' | 'desc';
    };
}

const STATUS_STYLES: Record<string, string> = {
    completed: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
    ongoing: 'bg-green-500/10 text-green-600 border-green-500/20',
    cancelled: 'bg-red-500/10 text-red-600 border-red-500/20',
    published: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
    draft: 'bg-muted text-muted-foreground',
};

function organizationLabel(event: EventResource): string {
    return event.organization?.acronym || event.organization?.name || 'Unknown';
}

function EventDetailsModal({
    event,
    onClose,
    onToggleFeature,
}: {
    event: EventResource;
    onClose: () => void;
    onToggleFeature: (event: EventResource) => void;
}) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden max-h-[90vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="p-6 border-b flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant="secondary"
                                className={`capitalize ${STATUS_STYLES[event.status] ?? ''}`}
                            >
                                {event.status === 'completed' ? 'Completed' : event.status}
                            </Badge>
                            <Badge variant="outline" className="capitalize text-xs">
                                {event.category_label || event.category}
                            </Badge>
                            {event.is_featured && (
                                <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20 text-xs flex items-center gap-1">
                                    <Star className="h-3 w-3 fill-yellow-500" /> Featured
                                </Badge>
                            )}
                        </div>
                        <h3 className="font-bold text-xl leading-tight truncate pt-1">
                            {event.title}
                        </h3>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5" />
                            Hosted by <span className="font-semibold text-foreground">{organizationLabel(event)}</span>
                        </p>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-lg shrink-0"
                        onClick={onClose}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </div>

                {/* Body Content */}
                <div className="p-6 space-y-6 overflow-y-auto flex-1 text-sm">
                    {/* Banner Preview if available */}
                    {event.banner_image && (
                        <div className="relative w-full h-44 rounded-xl overflow-hidden border border-border bg-muted">
                            <img
                                src={event.banner_image}
                                alt={event.title}
                                className="w-full h-full object-cover"
                            />
                        </div>
                    )}

                    {/* Event Stats Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-muted/40 p-4 rounded-xl border border-border/50">
                        <div>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Registrations
                            </span>
                            <span className="text-lg font-black">
                                {event.registrations_count ?? 0}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Capacity
                            </span>
                            <span className="text-lg font-black">
                                {event.max_participants ? event.max_participants : 'Unlimited'}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Fee
                            </span>
                            <span className="text-lg font-black">
                                {event.fee && event.fee > 0 ? `₱${event.fee}` : 'Free'}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Attendance
                            </span>
                            <span className="text-sm font-bold">
                                {event.attendance_required ? 'Required' : 'Optional'}
                            </span>
                        </div>
                    </div>

                    {/* Schedule & Location */}
                    <div className="space-y-3">
                        <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/20 border border-border/40">
                            <Calendar className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wider">Date &amp; Time</p>
                                <p className="font-medium text-sm text-foreground">
                                    {formatEventScheduleDetails(event).map((line) => <span className="block" key={line}>{line}</span>)}
                                </p>
                            </div>
                        </div>

                        {event.venue && (
                            <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/20 border border-border/40">
                                <MapPin className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                                <div>
                                    <p className="font-semibold text-xs text-muted-foreground uppercase tracking-wider">Location / Venue</p>
                                    <p className="font-medium text-sm text-foreground">{event.venue}</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Description */}
                    {event.description && (
                        <div className="space-y-1.5">
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                Event Description
                            </span>
                            <p className="text-foreground text-xs leading-relaxed bg-muted/50 rounded-xl p-4 border border-border/40 whitespace-pre-wrap">
                                {event.description}
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer Controls */}
                <div className="p-4 bg-muted/20 border-t border-border flex items-center justify-between gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className="rounded-xl gap-1.5"
                        onClick={() => onToggleFeature(event)}
                    >
                        <Star className={`h-4 w-4 ${event.is_featured ? 'fill-yellow-500 text-yellow-500' : ''}`} />
                        {event.is_featured ? 'Unfeature' : 'Feature'}
                    </Button>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" className="rounded-xl" onClick={onClose}>
                            Close
                        </Button>
                        <Button asChild size="sm" className="rounded-xl gap-1">
                            <Link href={`/admin/events/${event.id}`}>
                                <ExternalLink className="h-4 w-4" /> View Event Details
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function AllEvents({ events, stats, departmentCounts, institutionalCount, unassignedCount, filters }: EventsProps) {
    const catalog = useAcademicCatalog();
    const [search, setSearch] = useState(filters.search ?? '');
    const selectedStatus = filters.status || 'all';
    const selectedCategory = filters.category || 'all';
    const selectedDepartment = filters.department || 'all';
    const pageSize = filters.per_page || 10;
    const sortColumn =
        (filters.sort_by as
            | 'title'
            | 'organization'
            | 'start_datetime'
            | 'registrations_count'
            | 'status') || 'start_datetime';
    const sortDirection = filters.sort_direction || 'desc';

    const [viewingEvent, setViewingEvent] = useState<EventResource | null>(null);

    const updateFilters = (newParams: {
        search?: string;
        status?: string;
        category?: string;
        department?: string;
        per_page?: number;
        sort_by?: string;
        sort_direction?: 'asc' | 'desc';
        page?: number;
    }) => {
        const query: Record<string, string | number> = {};

        const nextSearch = newParams.search !== undefined ? newParams.search : search;
        const nextStatus = newParams.status !== undefined ? newParams.status : selectedStatus;
        const nextCategory = newParams.category !== undefined ? newParams.category : selectedCategory;
        const nextDepartment = newParams.department !== undefined ? newParams.department : selectedDepartment;
        const nextPerPage = newParams.per_page !== undefined ? newParams.per_page : pageSize;
        const nextSortBy = newParams.sort_by !== undefined ? newParams.sort_by : sortColumn;
        const nextSortDir = newParams.sort_direction !== undefined ? newParams.sort_direction : sortDirection;

        if (nextSearch.trim()) query.search = nextSearch.trim();
        if (nextStatus && nextStatus !== 'all') query.status = nextStatus;
        if (nextCategory && nextCategory !== 'all') query.category = nextCategory;
        if (nextDepartment && nextDepartment !== 'all') query.department = nextDepartment;
        if (nextPerPage && nextPerPage !== 10) query.per_page = nextPerPage;
        if (nextSortBy && (nextSortBy !== 'start_datetime' || nextSortDir !== 'desc')) {
            query.sort_by = nextSortBy;
            query.sort_direction = nextSortDir;
        }
        if (newParams.page && newParams.page > 1) {
            query.page = newParams.page;
        }

        router.get('/admin/events', query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSort = (
        column: 'title' | 'organization' | 'start_datetime' | 'registrations_count' | 'status',
    ) => {
        const nextDir = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
        updateFilters({ sort_by: column, sort_direction: nextDir, page: 1 });
    };

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        updateFilters({ search, page: 1 });
    };

    const clearSearch = () => {
        setSearch('');
        updateFilters({ search: '', page: 1 });
    };

    const resetFilters = () => {
        setSearch('');
        updateFilters({
            search: '',
            status: 'all',
            category: 'all',
            department: 'all',
            per_page: 10,
            sort_by: 'start_datetime',
            sort_direction: 'desc',
            page: 1,
        });
    };

    const hasActiveFilters =
        Boolean(search.trim()) ||
        selectedStatus !== 'all' ||
        selectedCategory !== 'all' ||
        selectedDepartment !== 'all' ||
        pageSize !== 10;

    const eventList = events.data;

    const sortedEventList = useMemo(() => {
        const list = [...eventList];
        return list.sort((a, b) => {
            let valA: string | number = '';
            let valB: string | number = '';

            if (sortColumn === 'title') {
                valA = a.title?.toLowerCase() ?? '';
                valB = b.title?.toLowerCase() ?? '';
            } else if (sortColumn === 'organization') {
                valA = organizationLabel(a).toLowerCase();
                valB = organizationLabel(b).toLowerCase();
            } else if (sortColumn === 'start_datetime') {
                valA = a.start_datetime ? new Date(a.start_datetime).getTime() : 0;
                valB = b.start_datetime ? new Date(b.start_datetime).getTime() : 0;
            } else if (sortColumn === 'registrations_count') {
                valA = a.registrations_count ?? 0;
                valB = b.registrations_count ?? 0;
            } else if (sortColumn === 'status') {
                valA = a.status?.toLowerCase() ?? '';
                valB = b.status?.toLowerCase() ?? '';
            }

            if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
    }, [eventList, sortColumn, sortDirection]);

    const exportToCsv = () => {
        if (!sortedEventList.length) return;

        const headers = ['Event Title', 'Category', 'Organizer', 'Date', 'Registrations', 'Capacity', 'Status', 'Featured'];
        const rows = sortedEventList.map((e) => [
            e.title ?? '',
            e.category_label || e.category || '',
            organizationLabel(e),
            formatEventSchedule(e),
            e.registrations_count ?? 0,
            e.max_participants ?? 'Unlimited',
            e.status ?? '',
            e.is_featured ? 'Yes' : 'No',
        ]);

        const csvContent = [
            headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
            ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
        ].join('\r\n');

        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `cspc-events-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
        toast.success('Events exported to CSV');
    };

    const paginationPages = useMemo(() => {
        const meta = events.meta;
        if (!meta || meta.last_page <= 1) return [];
        const current = meta.current_page;
        const total = meta.last_page;

        if (total <= 7) {
            return Array.from({ length: total }, (_, i) => i + 1);
        }
        if (current <= 4) {
            return [1, 2, 3, 4, 5, '...', total];
        }
        if (current >= total - 3) {
            return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
        }
        return [1, '...', current - 1, current, current + 1, '...', total];
    }, [events.meta]);

    const toggleFeature = (event: EventResource) => {
        router.patch(updateEvent.url(event.id), { is_featured: !event.is_featured }, { preserveScroll: true });
    };

    const cancelEvent = (event: EventResource) => {
        router.patch(updateEvent.url(event.id), { status: 'cancelled' }, { preserveScroll: true });
    };

    const remove = (event: EventResource) => {
        router.delete(destroyEvent.url(event.id), { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Events" />

            {viewingEvent && (
                <EventDetailsModal
                    event={viewingEvent}
                    onClose={() => setViewingEvent(null)}
                    onToggleFeature={toggleFeature}
                />
            )}

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Campus Events</h2>
                        <p className="text-muted-foreground text-sm mt-1">Institutional monitoring, moderation, and oversight across all registered events.</p>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button asChild variant="outline" size="sm" className="rounded-xl gap-1.5 shadow-2xs">
                            <Link href="/admin/dashboard">
                                <CalendarDays className="h-4 w-4 text-primary" />
                                <span>Master Calendar</span>
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Stats Row with interactive quick filtering */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card
                        className={`border-border shadow-2xs rounded-2xl cursor-pointer transition-all hover:shadow-md ${
                            selectedStatus === 'all' ? 'ring-2 ring-primary' : ''
                        }`}
                        onClick={() => updateFilters({ status: 'all', page: 1 })}
                    >
                        <CardContent className="p-5 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300 shrink-0">
                                <CalendarDays className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Total Events</p>
                                <p className="text-2xl font-black mt-0.5 tracking-tight">{stats.total}</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        className={`border-border shadow-2xs rounded-2xl cursor-pointer transition-all hover:shadow-md ${
                            selectedStatus === 'ongoing' ? 'ring-2 ring-emerald-500' : ''
                        }`}
                        onClick={() =>
                            updateFilters({
                                status: selectedStatus === 'ongoing' ? 'all' : 'ongoing',
                                page: 1,
                            })
                        }
                    >
                        <CardContent className="p-5 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300 shrink-0">
                                <Clock className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Ongoing</p>
                                <p className="text-2xl font-black mt-0.5 tracking-tight text-emerald-600 dark:text-emerald-400">
                                    {stats.ongoing}
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        className={`border-border shadow-2xs rounded-2xl cursor-pointer transition-all hover:shadow-md ${
                            selectedStatus === 'completed' ? 'ring-2 ring-blue-500' : ''
                        }`}
                        onClick={() =>
                            updateFilters({
                                status: selectedStatus === 'completed' ? 'all' : 'completed',
                                page: 1,
                            })
                        }
                    >
                        <CardContent className="p-5 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-600 dark:bg-blue-400/20 dark:text-blue-300 shrink-0">
                                <CheckCircle2 className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Completed</p>
                                <p className="text-2xl font-black mt-0.5 tracking-tight text-blue-600 dark:text-blue-400">
                                    {stats.completed}
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        className={`border-border shadow-2xs rounded-2xl cursor-pointer transition-all hover:shadow-md ${
                            selectedStatus === 'cancelled' ? 'ring-2 ring-red-500' : ''
                        }`}
                        onClick={() =>
                            updateFilters({
                                status: selectedStatus === 'cancelled' ? 'all' : 'cancelled',
                                page: 1,
                            })
                        }
                    >
                        <CardContent className="p-5 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-red-500/10 text-red-600 dark:bg-red-400/20 dark:text-red-300 shrink-0">
                                <XCircle className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Cancelled</p>
                                <p className="text-2xl font-black mt-0.5 tracking-tight text-red-600 dark:text-red-400">
                                    {stats.cancelled}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <section
                    aria-labelledby="event-colleges-heading"
                    className="space-y-3"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3
                                id="event-colleges-heading"
                                className="text-base font-semibold"
                            >
                                Events by organizing college
                            </h3>
                            <p className="text-xs text-muted-foreground">
                                Select a card to filter the event directory.
                                Counts include all event statuses.
                            </p>
                        </div>
                        {selectedDepartment !== 'all' && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    updateFilters({
                                        department: 'all',
                                        page: 1,
                                    })
                                }
                            >
                                Clear college filter
                            </Button>
                        )}
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                        {catalog.colleges.map((college) => {
                            const colors = getDepartmentColors(college.code);
                            const isSelected =
                                selectedDepartment === college.code;
                            return (
                                <button
                                    key={college.id}
                                    type="button"
                                    title={college.name}
                                    aria-label={`${college.name}: ${departmentCounts[college.code] ?? 0} events`}
                                    aria-pressed={isSelected}
                                    onClick={() =>
                                        updateFilters({
                                            department: isSelected
                                                ? 'all'
                                                : college.code,
                                            page: 1,
                                        })
                                    }
                                    className={`group flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-3 text-center shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${isSelected ? 'ring-2 ring-primary' : ''}`}
                                >
                                    <span
                                        className={`rounded-xl p-2 transition-transform group-hover:scale-110 ${colors.className}`}
                                    >
                                        <GraduationCap className="size-4" />
                                    </span>
                                    <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                                        {college.code}
                                    </span>
                                    <strong className="text-lg leading-none">
                                        {departmentCounts[college.code] ?? 0}
                                    </strong>
                                    {!college.is_active && (
                                        <span className="text-[10px] text-muted-foreground">
                                            Inactive
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                        <button
                            type="button"
                            aria-label={`Institutional: ${institutionalCount} events`}
                            aria-pressed={
                                selectedDepartment === 'institutional'
                            }
                            onClick={() =>
                                updateFilters({
                                    department:
                                        selectedDepartment === 'institutional'
                                            ? 'all'
                                            : 'institutional',
                                    page: 1,
                                })
                            }
                            className={`group flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-3 text-center shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${selectedDepartment === 'institutional' ? 'ring-2 ring-primary' : ''}`}
                        >
                            <span className="rounded-xl bg-primary/10 p-2 text-primary transition-transform group-hover:scale-110">
                                <Building2 className="size-4" />
                            </span>
                            <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                                Inst.
                            </span>
                            <strong className="text-lg leading-none">
                                {institutionalCount}
                            </strong>
                        </button>
                        {unassignedCount > 0 && (
                            <button
                                type="button"
                                aria-label={`Unassigned: ${unassignedCount} events`}
                                aria-pressed={
                                    selectedDepartment === 'unassigned'
                                }
                                onClick={() =>
                                    updateFilters({
                                        department:
                                            selectedDepartment === 'unassigned'
                                                ? 'all'
                                                : 'unassigned',
                                        page: 1,
                                    })
                                }
                                className={`group flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-3 text-center shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${selectedDepartment === 'unassigned' ? 'ring-2 ring-primary' : ''}`}
                            >
                                <span className="rounded-xl bg-muted p-2 text-muted-foreground transition-transform group-hover:scale-110">
                                    <Building2 className="size-4" />
                                </span>
                                <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                                    Other
                                </span>
                                <strong className="text-lg leading-none">
                                    {unassignedCount}
                                </strong>
                            </button>
                        )}
                    </div>
                </section>

                {/* Global Events DataTable */}
                <Card className="border-border shadow-sm overflow-hidden">
                    <CardHeader className="border-b py-4 space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Calendar className="h-5 w-5 text-primary" /> Platform-wide Events Directory
                                </CardTitle>
                                <CardDescription>Search, filter, inspect, and moderate all campus activities.</CardDescription>
                            </div>

                            {hasActiveFilters && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={resetFilters}
                                    className="h-8 gap-1.5 text-xs rounded-lg"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Reset Filters</span>
                                </Button>
                            )}
                        </div>

                        {/* Status Filter Pills */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-1 rounded-xl bg-muted/40 p-1 text-xs">
                                <button
                                    type="button"
                                    onClick={() => updateFilters({ status: 'all', page: 1 })}
                                    className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
                                        selectedStatus === 'all'
                                            ? 'bg-background text-foreground shadow'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    All ({stats.total})
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateFilters({
                                            status: selectedStatus === 'ongoing' ? 'all' : 'ongoing',
                                            page: 1,
                                        })
                                    }
                                    className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
                                        selectedStatus === 'ongoing'
                                            ? 'bg-background font-bold text-emerald-600 shadow'
                                            : 'text-muted-foreground hover:text-emerald-600'
                                    }`}
                                >
                                    Ongoing ({stats.ongoing})
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateFilters({
                                            status: selectedStatus === 'completed' ? 'all' : 'completed',
                                            page: 1,
                                        })
                                    }
                                    className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
                                        selectedStatus === 'completed'
                                            ? 'bg-background font-bold text-blue-600 shadow'
                                            : 'text-muted-foreground hover:text-blue-600'
                                    }`}
                                >
                                    Completed ({stats.completed})
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateFilters({
                                            status: selectedStatus === 'cancelled' ? 'all' : 'cancelled',
                                            page: 1,
                                        })
                                    }
                                    className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
                                        selectedStatus === 'cancelled'
                                            ? 'bg-background font-bold text-red-600 shadow'
                                            : 'text-muted-foreground hover:text-red-600'
                                    }`}
                                >
                                    Cancelled ({stats.cancelled})
                                </button>
                            </div>
                        </div>

                        {/* DataTables Controls Toolbar */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t">
                            {/* Left: Page size selector & CSV export */}
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
                                    <span>Show</span>
                                    <Select
                                        value={String(pageSize)}
                                        onValueChange={(val) => {
                                            updateFilters({
                                                per_page: Number(val),
                                                page: 1,
                                            });
                                        }}
                                    >
                                        <SelectTrigger className="h-8 w-[72px] rounded-lg text-xs font-semibold bg-background">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="rounded-xl">
                                            <SelectItem value="10">10</SelectItem>
                                            <SelectItem value="25">25</SelectItem>
                                            <SelectItem value="50">50</SelectItem>
                                            <SelectItem value="100">100</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <span>entries</span>
                                </div>

                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={exportToCsv}
                                    disabled={sortedEventList.length === 0}
                                    className="h-8 gap-1.5 text-xs font-semibold rounded-lg"
                                    title="Export events to CSV"
                                >
                                    <Download className="h-3.5 w-3.5 text-emerald-500" />
                                    <span>Export CSV</span>
                                </Button>
                            </div>

                            {/* Right: Search box */}
                            <form
                                onSubmit={submitSearch}
                                className="relative w-full sm:w-72"
                            >
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    className="pl-9 pr-8 h-8 text-xs rounded-lg"
                                    placeholder="Search by title, organizer, category..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={clearSearch}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                        title="Clear search"
                                    >
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </form>
                        </div>
                    </CardHeader>

                    {/* Table Area */}
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-muted/30">
                                        {/* Sortable: Title */}
                                        <TableHead
                                            className="font-bold cursor-pointer select-none hover:bg-muted/60 transition-colors"
                                            onClick={() => handleSort('title')}
                                            title="Click to sort by Title"
                                        >
                                            <div className="flex items-center gap-1.5">
                                                <span>Event Title</span>
                                                {sortColumn === 'title' ? (
                                                    sortDirection === 'asc' ? (
                                                        <ArrowUp className="h-3.5 w-3.5 text-primary" />
                                                    ) : (
                                                        <ArrowDown className="h-3.5 w-3.5 text-primary" />
                                                    )
                                                ) : (
                                                    <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/40 opacity-70" />
                                                )}
                                            </div>
                                        </TableHead>

                                        {/* Sortable: Organizer */}
                                        <TableHead
                                            className="font-bold cursor-pointer select-none hover:bg-muted/60 transition-colors"
                                            onClick={() => handleSort('organization')}
                                            title="Click to sort by Organizer"
                                        >
                                            <div className="flex items-center gap-1.5">
                                                <span>Organizer</span>
                                                {sortColumn === 'organization' ? (
                                                    sortDirection === 'asc' ? (
                                                        <ArrowUp className="h-3.5 w-3.5 text-primary" />
                                                    ) : (
                                                        <ArrowDown className="h-3.5 w-3.5 text-primary" />
                                                    )
                                                ) : (
                                                    <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/40 opacity-70" />
                                                )}
                                            </div>
                                        </TableHead>

                                        {/* Sortable: Schedule */}
                                        <TableHead
                                            className="font-bold cursor-pointer select-none hover:bg-muted/60 transition-colors"
                                            onClick={() => handleSort('start_datetime')}
                                            title="Click to sort by Schedule"
                                        >
                                            <div className="flex items-center gap-1.5">
                                                <span>Schedule</span>
                                                {sortColumn === 'start_datetime' ? (
                                                    sortDirection === 'asc' ? (
                                                        <ArrowUp className="h-3.5 w-3.5 text-primary" />
                                                    ) : (
                                                        <ArrowDown className="h-3.5 w-3.5 text-primary" />
                                                    )
                                                ) : (
                                                    <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/40 opacity-70" />
                                                )}
                                            </div>
                                        </TableHead>

                                        {/* Sortable: Registrations */}
                                        <TableHead
                                            className="font-bold text-center cursor-pointer select-none hover:bg-muted/60 transition-colors"
                                            onClick={() => handleSort('registrations_count')}
                                            title="Click to sort by Registrations"
                                        >
                                            <div className="flex items-center justify-center gap-1.5">
                                                <span>Registrations</span>
                                                {sortColumn === 'registrations_count' ? (
                                                    sortDirection === 'asc' ? (
                                                        <ArrowUp className="h-3.5 w-3.5 text-primary" />
                                                    ) : (
                                                        <ArrowDown className="h-3.5 w-3.5 text-primary" />
                                                    )
                                                ) : (
                                                    <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/40 opacity-70" />
                                                )}
                                            </div>
                                        </TableHead>

                                        {/* Sortable: Status */}
                                        <TableHead
                                            className="font-bold cursor-pointer select-none hover:bg-muted/60 transition-colors"
                                            onClick={() => handleSort('status')}
                                            title="Click to sort by Status"
                                        >
                                            <div className="flex items-center gap-1.5">
                                                <span>Status</span>
                                                {sortColumn === 'status' ? (
                                                    sortDirection === 'asc' ? (
                                                        <ArrowUp className="h-3.5 w-3.5 text-primary" />
                                                    ) : (
                                                        <ArrowDown className="h-3.5 w-3.5 text-primary" />
                                                    )
                                                ) : (
                                                    <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/40 opacity-70" />
                                                )}
                                            </div>
                                        </TableHead>

                                        <TableHead className="text-right font-bold">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {sortedEventList.map((event) => (
                                        <TableRow key={event.id} className="hover:bg-muted/50 transition-colors">
                                            <TableCell>
                                                <div
                                                    className="flex flex-col cursor-pointer group"
                                                    onClick={() => setViewingEvent(event)}
                                                >
                                                    <span className="font-bold text-sm flex items-center gap-1.5 group-hover:text-primary transition-colors">
                                                        {event.title}
                                                        {event.is_featured && <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />}
                                                    </span>
                                                    <span className="text-[10px] text-muted-foreground uppercase tracking-widest capitalize">
                                                        {event.category_label || event.category}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                                                    <span className="text-sm font-medium">{organizationLabel(event)}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-sm text-muted-foreground">
                                                {formatEventSchedule(event)}
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <Users className="h-3.5 w-3.5 text-muted-foreground" />
                                                    <span className="text-sm font-bold text-foreground">
                                                        {event.registrations_count ?? 0}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary" className={`capitalize ${STATUS_STYLES[event.status] ?? ''}`}>
                                                    {event.status === 'completed' ? 'Completed' : event.status}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                                                            <MoreHorizontal className="h-4 w-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end" className="w-48 rounded-xl">
                                                        <DropdownMenuLabel>Event Controls</DropdownMenuLabel>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => setViewingEvent(event)}>
                                                            <Eye className="h-4 w-4" /> View Details
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => toggleFeature(event)}>
                                                            <Star className="h-4 w-4" /> {event.is_featured ? 'Unfeature' : 'Feature'} Event
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem className="gap-2 cursor-pointer text-orange-500" onClick={() => cancelEvent(event)}>
                                                            <XCircle className="h-4 w-4" /> Cancel Event
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem className="gap-2 cursor-pointer text-destructive" onClick={() => remove(event)}>
                                                            <Trash2 className="h-4 w-4" /> Delete Event
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    ))}

                                    {/* Empty State */}
                                    {sortedEventList.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={6} className="py-12 text-center">
                                                <div className="flex flex-col items-center justify-center space-y-3">
                                                    <div className="p-3 rounded-full bg-muted text-muted-foreground">
                                                        <Search className="h-6 w-6" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <p className="font-semibold text-sm">No matching events found</p>
                                                        <p className="text-xs text-muted-foreground max-w-sm">
                                                            {hasActiveFilters
                                                                ? 'No events match your search or filter criteria.'
                                                                : 'No campus events are currently registered on the platform.'}
                                                        </p>
                                                    </div>
                                                    {hasActiveFilters && (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={resetFilters}
                                                            className="gap-1.5 text-xs rounded-lg mt-2"
                                                        >
                                                            <RotateCcw className="h-3 w-3" /> Reset Filters
                                                        </Button>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        {/* DataTables Footer: Info + Pagination */}
                        <div className="p-4 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
                            <div>
                                {events.meta.total === 0 ? (
                                    <span>Showing 0 to 0 of 0 entries</span>
                                ) : (
                                    <span>
                                        Showing <strong className="font-semibold text-foreground">{events.meta.from ?? 1}</strong> to{' '}
                                        <strong className="font-semibold text-foreground">{events.meta.to ?? events.meta.total}</strong> of{' '}
                                        <strong className="font-semibold text-foreground">{events.meta.total}</strong> entries
                                        {events.meta.total !== stats.total && (
                                            <span className="ml-1 opacity-80">
                                                (filtered from {stats.total} total)
                                            </span>
                                        )}
                                    </span>
                                )}
                            </div>

                            {/* Pagination Controls */}
                            {events.meta.last_page > 1 && (
                                <div className="flex items-center gap-1 select-none">
                                    {/* First Page */}
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8 rounded-lg"
                                        onClick={() => updateFilters({ page: 1 })}
                                        disabled={events.meta.current_page === 1}
                                        title="First page"
                                    >
                                        <ChevronsLeft className="h-3.5 w-3.5" />
                                    </Button>

                                    {/* Previous Page */}
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8 rounded-lg"
                                        onClick={() => updateFilters({ page: events.meta.current_page - 1 })}
                                        disabled={events.meta.current_page === 1}
                                        title="Previous page"
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" />
                                    </Button>

                                    {/* Numbered Page Buttons */}
                                    {paginationPages.map((p, idx) =>
                                        p === '...' ? (
                                            <span key={`dots-${idx}`} className="px-1.5 text-muted-foreground font-semibold">
                                                ...
                                            </span>
                                        ) : (
                                            <Button
                                                key={`page-${p}`}
                                                variant={events.meta.current_page === p ? 'default' : 'outline'}
                                                size="icon"
                                                className={`h-8 w-8 rounded-lg text-xs font-semibold ${
                                                    events.meta.current_page === p
                                                        ? 'shadow-xs pointer-events-none'
                                                        : 'hover:bg-muted'
                                                }`}
                                                onClick={() => updateFilters({ page: Number(p) })}
                                            >
                                                {p}
                                            </Button>
                                        ),
                                    )}

                                    {/* Next Page */}
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8 rounded-lg"
                                        onClick={() => updateFilters({ page: events.meta.current_page + 1 })}
                                        disabled={events.meta.current_page === events.meta.last_page}
                                        title="Next page"
                                    >
                                        <ChevronRight className="h-3.5 w-3.5" />
                                    </Button>

                                    {/* Last Page */}
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8 rounded-lg"
                                        onClick={() => updateFilters({ page: events.meta.last_page })}
                                        disabled={events.meta.current_page === events.meta.last_page}
                                        title="Last page"
                                    >
                                        <ChevronsRight className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
