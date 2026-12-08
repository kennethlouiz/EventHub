import { Head, Link } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Download,
    RotateCcw,
    Search,
    Users,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { showForEvent } from '@/actions/App/Http/Controllers/Organization/ParticipantController';
import { DataTableShell } from '@/components/layout/data-table-shell';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, EventResource, StudentSummary } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Participants', href: '/organization/participants' },
];

const NO_COURSE_FILTER = '__no_course__';

type SortColumn = 'student' | 'student_id' | 'course' | 'year_section';

interface ParticipantsProps {
    events: { data: EventResource[] };
    organizationDepartment: string | null;
    organizationStudents: { data: StudentSummary[] };
    isInstitutional?: boolean;
}

function formatDate(iso: string | null | undefined): string {
    if (!iso) {
        return '—';
    }
    return new Date(iso).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });
}

function eventDate(event: EventResource): string {
    return formatDate(event.start_datetime);
}

export default function Participants({
    events,
    organizationDepartment,
    organizationStudents,
    isInstitutional = false,
}: ParticipantsProps) {
    const [search, setSearch] = useState('');
    const [courseFilter, setCourseFilter] = useState('all');
    const [view, setView] = useState<'students' | 'events'>(
        isInstitutional ? 'events' : 'students',
    );

    // DataTables state
    const [pageSize, setPageSize] = useState<number>(10);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [sortColumn, setSortColumn] = useState<SortColumn>('student');
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

    const courseOptions = useMemo(() => {
        const options = new Map<string, string>();

        organizationStudents.data.forEach((student) => {
            const code = student.course_code || NO_COURSE_FILTER;
            const label = student.course_code || 'No course';

            if (!options.has(code)) {
                options.set(code, label);
            }
        });

        return Array.from(options.entries()).sort(
            ([, firstLabel], [, secondLabel]) =>
                firstLabel.localeCompare(secondLabel),
        );
    }, [organizationStudents.data]);

    const handleSort = (column: SortColumn) => {
        if (sortColumn === column) {
            setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortColumn(column);
            setSortDirection('asc');
        }
        setCurrentPage(1);
    };

    const resetFilters = () => {
        setSearch('');
        setCourseFilter('all');
        setCurrentPage(1);
    };

    const filteredAndSortedStudents = useMemo(() => {
        const query = search.trim().toLowerCase();

        const filtered = organizationStudents.data.filter((student) => {
            const matchesSearch =
                !query ||
                student.name.toLowerCase().includes(query) ||
                (student.email ?? '').toLowerCase().includes(query) ||
                (student.student_number ?? '').toLowerCase().includes(query) ||
                (student.course_code ?? '').toLowerCase().includes(query) ||
                (student.course_name ?? '').toLowerCase().includes(query) ||
                (student.course_search ?? student.course ?? '')
                    .toLowerCase()
                    .includes(query) ||
                (student.year_level ?? '').toLowerCase().includes(query) ||
                (student.section ?? '').toLowerCase().includes(query);

            const matchesCourse =
                courseFilter === 'all' ||
                (courseFilter === NO_COURSE_FILTER
                    ? !student.course_code
                    : student.course_code === courseFilter);

            return matchesSearch && matchesCourse;
        });

        filtered.sort((a, b) => {
            let result = 0;
            if (sortColumn === 'student') {
                result = (a.name ?? '').localeCompare(b.name ?? '', undefined, {
                    sensitivity: 'base',
                });
                if (result === 0) {
                    result = (a.email ?? '').localeCompare(
                        b.email ?? '',
                        undefined,
                        { sensitivity: 'base' },
                    );
                }
            } else if (sortColumn === 'student_id') {
                const idA = a.student_number ?? '';
                const idB = b.student_number ?? '';
                result = idA.localeCompare(idB, undefined, {
                    numeric: true,
                    sensitivity: 'base',
                });
            } else if (sortColumn === 'course') {
                const courseA = a.course_code ?? a.course ?? '';
                const courseB = b.course_code ?? b.course ?? '';
                result = courseA.localeCompare(courseB, undefined, {
                    sensitivity: 'base',
                });
                if (result === 0) {
                    result = (a.name ?? '').localeCompare(
                        b.name ?? '',
                        undefined,
                        { sensitivity: 'base' },
                    );
                }
            } else if (sortColumn === 'year_section') {
                const yrA = [a.year_level, a.section].filter(Boolean).join(' ');
                const yrB = [b.year_level, b.section].filter(Boolean).join(' ');
                result = yrA.localeCompare(yrB, undefined, {
                    numeric: true,
                    sensitivity: 'base',
                });
                if (result === 0) {
                    result = (a.name ?? '').localeCompare(
                        b.name ?? '',
                        undefined,
                        { sensitivity: 'base' },
                    );
                }
            }

            return sortDirection === 'asc' ? result : -result;
        });

        return filtered;
    }, [
        organizationStudents.data,
        search,
        courseFilter,
        sortColumn,
        sortDirection,
    ]);

    // Pagination calculations
    const totalRecords = filteredAndSortedStudents.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

    const startIndex = (safeCurrentPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, totalRecords);
    const paginatedStudents = useMemo(() => {
        return filteredAndSortedStudents.slice(startIndex, endIndex);
    }, [filteredAndSortedStudents, startIndex, endIndex]);

    const paginationRange = useMemo(() => {
        if (totalPages <= 7) {
            return Array.from({ length: totalPages }, (_, i) => i + 1);
        }
        if (safeCurrentPage <= 4) {
            return [1, 2, 3, 4, 5, '...', totalPages];
        }
        if (safeCurrentPage >= totalPages - 3) {
            return [
                1,
                '...',
                totalPages - 4,
                totalPages - 3,
                totalPages - 2,
                totalPages - 1,
                totalPages,
            ];
        }
        return [
            1,
            '...',
            safeCurrentPage - 1,
            safeCurrentPage,
            safeCurrentPage + 1,
            '...',
            totalPages,
        ];
    }, [totalPages, safeCurrentPage]);

    // CSV Export
    const exportToCsv = () => {
        if (filteredAndSortedStudents.length === 0) {
            return;
        }

        const deptName = organizationDepartment ?? 'department';
        const headers = [
            'Name',
            'Email',
            'Student ID',
            'Course Code',
            'Course Name',
            'Year Level',
            'Section',
        ];
        const rows = filteredAndSortedStudents.map((s) => [
            s.name ?? '',
            s.email ?? '',
            s.student_number ?? '',
            s.course_code ?? '',
            s.course_name ?? s.course ?? '',
            s.year_level ? `${s.year_level} Year` : '',
            s.section ? `Sec ${s.section}` : '',
        ]);

        const csvContent = [
            headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
            ...rows.map((row) =>
                row
                    .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
                    .join(','),
            ),
        ].join('\r\n');

        const blob = new Blob(['\uFEFF' + csvContent], {
            type: 'text/csv;charset=utf-8;',
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${deptName.toLowerCase()}-students-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Participants" />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="space-y-1">
                    <h2 className="text-2xl font-bold tracking-tight">
                        Participants
                    </h2>
                    <p className="text-muted-foreground">
                        {isInstitutional
                            ? 'Open an event to manage its participants.'
                            : 'Browse students in your department or open an event to manage its participants.'}
                    </p>
                </div>

                <div className="flex flex-wrap gap-2 border-b">
                    {[
                        ['students', 'Department students'],
                        ['events', 'Event participants'],
                    ]
                        .filter(([value]) => !isInstitutional || value !== 'students')
                        .map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            className={`border-b-2 px-3 py-2 text-sm font-medium ${
                                view === value
                                    ? 'border-primary text-foreground'
                                    : 'border-transparent text-muted-foreground hover:text-foreground'
                            }`}
                            onClick={() => {
                                setView(value as 'students' | 'events');
                                setSearch('');
                                setCourseFilter('all');
                                setCurrentPage(1);
                            }}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {view === 'students' ? (
                    <section className="space-y-4">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h3 className="text-lg font-semibold tracking-tight">
                                    Students under{' '}
                                    {organizationDepartment ??
                                        'your department'}
                                </h3>
                                <p className="text-sm text-muted-foreground">
                                    {organizationStudents.data.length} total
                                    student
                                    {organizationStudents.data.length === 1
                                        ? ''
                                        : 's'}
                                </p>
                            </div>
                        </div>

                        {/* DataTable Card */}
                        <Card className="overflow-hidden border shadow-xs">
                            <CardHeader className="space-y-4 p-4 sm:p-5">
                                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                    <div className="flex items-center gap-2.5">
                                        <CardTitle className="text-base font-bold">
                                            {organizationDepartment ??
                                                'Department students'}
                                        </CardTitle>
                                        <Badge
                                            variant="secondary"
                                            className="px-2 py-0.5 text-xs font-semibold"
                                        >
                                            {totalRecords}
                                        </Badge>
                                    </div>
                                    {(search || courseFilter !== 'all') && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={resetFilters}
                                            className="h-8 gap-1.5 self-start text-xs text-muted-foreground hover:text-foreground sm:self-auto"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                            Reset filters
                                        </Button>
                                    )}
                                </div>

                                {/* DataTables Controls Toolbar */}
                                <div className="flex flex-col justify-between gap-3 border-t pt-3 lg:flex-row lg:items-center">
                                    {/* Page size & Export CSV */}
                                    <div className="flex flex-wrap items-center gap-3">
                                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                                            <span>Show</span>
                                            <Select
                                                value={String(pageSize)}
                                                onValueChange={(val) => {
                                                    setPageSize(Number(val));
                                                    setCurrentPage(1);
                                                }}
                                            >
                                                <SelectTrigger className="h-8 w-[72px] rounded-lg bg-background text-xs font-semibold">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl">
                                                    <SelectItem value="10">
                                                        10
                                                    </SelectItem>
                                                    <SelectItem value="25">
                                                        25
                                                    </SelectItem>
                                                    <SelectItem value="50">
                                                        50
                                                    </SelectItem>
                                                    <SelectItem value="100">
                                                        100
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <span>entries</span>
                                        </div>

                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={exportToCsv}
                                            disabled={
                                                filteredAndSortedStudents.length ===
                                                0
                                            }
                                            className="h-8 gap-1.5 rounded-lg text-xs font-semibold"
                                            title="Export filtered students to CSV"
                                        >
                                            <Download className="h-3.5 w-3.5 text-emerald-500" />
                                            <span>Export CSV</span>
                                        </Button>
                                    </div>

                                    {/* Course Filter & Search */}
                                    <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
                                        <div className="flex items-center gap-1.5">
                                            <span className="shrink-0 text-xs font-medium text-muted-foreground">
                                                Course:
                                            </span>
                                            <Select
                                                value={courseFilter}
                                                onValueChange={(val) => {
                                                    setCourseFilter(val);
                                                    setCurrentPage(1);
                                                }}
                                            >
                                                <SelectTrigger className="h-8 w-full rounded-lg bg-background text-xs font-medium sm:w-40">
                                                    <SelectValue placeholder="All courses" />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl">
                                                    <SelectItem value="all">
                                                        All courses
                                                    </SelectItem>
                                                    {courseOptions.map(
                                                        ([value, label]) => (
                                                            <SelectItem
                                                                key={value}
                                                                value={value}
                                                            >
                                                                {label}
                                                            </SelectItem>
                                                        ),
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="relative w-full sm:w-64">
                                            <Search className="absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                                            <Input
                                                placeholder="Search students..."
                                                className="h-8 rounded-lg bg-background pr-8 pl-8 text-xs"
                                                value={search}
                                                onChange={(e) => {
                                                    setSearch(e.target.value);
                                                    setCurrentPage(1);
                                                }}
                                            />
                                            {search && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSearch('');
                                                        setCurrentPage(1);
                                                    }}
                                                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                                    title="Clear search"
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </CardHeader>

                            <CardContent className="p-0">
                                <DataTableShell>
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="bg-muted/30">
                                                {/* Sortable: Student */}
                                                <TableHead
                                                    className="cursor-pointer pl-4 font-bold transition-colors select-none hover:bg-muted/60"
                                                    onClick={() =>
                                                        handleSort('student')
                                                    }
                                                    title="Click to sort by Student name"
                                                >
                                                    <div className="flex items-center gap-1.5">
                                                        <span>Student</span>
                                                        {sortColumn ===
                                                        'student' ? (
                                                            sortDirection ===
                                                            'asc' ? (
                                                                <ArrowUp className="h-3.5 w-3.5 text-primary" />
                                                            ) : (
                                                                <ArrowDown className="h-3.5 w-3.5 text-primary" />
                                                            )
                                                        ) : (
                                                            <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/40 opacity-70" />
                                                        )}
                                                    </div>
                                                </TableHead>

                                                {/* Sortable: Student ID */}
                                                <TableHead
                                                    className="cursor-pointer font-bold transition-colors select-none hover:bg-muted/60"
                                                    onClick={() =>
                                                        handleSort('student_id')
                                                    }
                                                    title="Click to sort by ID Number"
                                                >
                                                    <div className="flex items-center gap-1.5">
                                                        <span>ID Number</span>
                                                        {sortColumn ===
                                                        'student_id' ? (
                                                            sortDirection ===
                                                            'asc' ? (
                                                                <ArrowUp className="h-3.5 w-3.5 text-primary" />
                                                            ) : (
                                                                <ArrowDown className="h-3.5 w-3.5 text-primary" />
                                                            )
                                                        ) : (
                                                            <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/40 opacity-70" />
                                                        )}
                                                    </div>
                                                </TableHead>

                                                {/* Sortable: Course */}
                                                <TableHead
                                                    className="cursor-pointer font-bold transition-colors select-none hover:bg-muted/60"
                                                    onClick={() =>
                                                        handleSort('course')
                                                    }
                                                    title="Click to sort by Course"
                                                >
                                                    <div className="flex items-center gap-1.5">
                                                        <span>Course</span>
                                                        {sortColumn ===
                                                        'course' ? (
                                                            sortDirection ===
                                                            'asc' ? (
                                                                <ArrowUp className="h-3.5 w-3.5 text-primary" />
                                                            ) : (
                                                                <ArrowDown className="h-3.5 w-3.5 text-primary" />
                                                            )
                                                        ) : (
                                                            <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/40 opacity-70" />
                                                        )}
                                                    </div>
                                                </TableHead>

                                                {/* Sortable: Year & Section */}
                                                <TableHead
                                                    className="cursor-pointer font-bold transition-colors select-none hover:bg-muted/60"
                                                    onClick={() =>
                                                        handleSort(
                                                            'year_section',
                                                        )
                                                    }
                                                    title="Click to sort by Year & Section"
                                                >
                                                    <div className="flex items-center gap-1.5">
                                                        <span>
                                                            Year & Section
                                                        </span>
                                                        {sortColumn ===
                                                        'year_section' ? (
                                                            sortDirection ===
                                                            'asc' ? (
                                                                <ArrowUp className="h-3.5 w-3.5 text-primary" />
                                                            ) : (
                                                                <ArrowDown className="h-3.5 w-3.5 text-primary" />
                                                            )
                                                        ) : (
                                                            <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/40 opacity-70" />
                                                        )}
                                                    </div>
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {paginatedStudents.map(
                                                (student) => (
                                                    <TableRow
                                                        key={student.id}
                                                        className="transition-colors hover:bg-muted/40"
                                                    >
                                                        <TableCell className="py-2.5 pl-4">
                                                            <div className="flex min-w-52 items-center gap-3">
                                                                <Avatar className="size-8 shrink-0 border border-border/50">
                                                                    <AvatarImage
                                                                        src={
                                                                            student.avatar ??
                                                                            undefined
                                                                        }
                                                                    />
                                                                    <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
                                                                        {student.name.charAt(
                                                                            0,
                                                                        )}
                                                                    </AvatarFallback>
                                                                </Avatar>
                                                                <div className="min-w-0">
                                                                    <span className="block truncate text-sm font-semibold text-foreground">
                                                                        {
                                                                            student.name
                                                                        }
                                                                    </span>
                                                                    {student.email && (
                                                                        <span className="block truncate text-xs text-muted-foreground">
                                                                            {
                                                                                student.email
                                                                            }
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="py-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground">
                                                            {student.student_number ??
                                                                '—'}
                                                        </TableCell>
                                                        <TableCell className="py-2.5 text-sm whitespace-nowrap">
                                                            <span
                                                                className="font-semibold text-foreground"
                                                                title={
                                                                    student.course_name ??
                                                                    student.course ??
                                                                    undefined
                                                                }
                                                            >
                                                                {student.course_code ??
                                                                    student.course ??
                                                                    '—'}
                                                            </span>
                                                            {student.course_name &&
                                                                student.course_code &&
                                                                student.course_name !==
                                                                    student.course_code && (
                                                                    <span
                                                                        className="block max-w-xs truncate text-[11px] text-muted-foreground"
                                                                        title={
                                                                            student.course_name
                                                                        }
                                                                    >
                                                                        {
                                                                            student.course_name
                                                                        }
                                                                    </span>
                                                                )}
                                                        </TableCell>
                                                        <TableCell className="py-2.5 text-sm whitespace-nowrap text-muted-foreground">
                                                            {[
                                                                student.year_level,
                                                                student.section,
                                                            ]
                                                                .filter(Boolean)
                                                                .join(' · ') ||
                                                                '—'}
                                                        </TableCell>
                                                    </TableRow>
                                                ),
                                            )}
                                            {paginatedStudents.length === 0 && (
                                                <TableRow>
                                                    <TableCell
                                                        colSpan={4}
                                                        className="py-12 text-center"
                                                    >
                                                        <div className="flex flex-col items-center justify-center space-y-2 text-muted-foreground">
                                                            <Users className="mb-1 h-8 w-8 text-muted-foreground/40" />
                                                            <p className="text-sm font-medium">
                                                                No students
                                                                match the
                                                                current filters.
                                                            </p>
                                                            {(search ||
                                                                courseFilter !==
                                                                    'all') && (
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={
                                                                        resetFilters
                                                                    }
                                                                    className="mt-1 gap-1.5 rounded-lg text-xs"
                                                                >
                                                                    <RotateCcw className="h-3 w-3" />{' '}
                                                                    Reset
                                                                    Filters
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </DataTableShell>

                                {/* DataTables Footer: Info + Pagination */}
                                <div className="flex flex-col items-center justify-between gap-4 border-t p-4 text-xs text-muted-foreground sm:flex-row">
                                    <div>
                                        {totalRecords === 0 ? (
                                            <span>
                                                Showing 0 to 0 of 0 entries
                                            </span>
                                        ) : (
                                            <span>
                                                Showing{' '}
                                                <strong className="font-semibold text-foreground">
                                                    {startIndex + 1}
                                                </strong>{' '}
                                                to{' '}
                                                <strong className="font-semibold text-foreground">
                                                    {endIndex}
                                                </strong>{' '}
                                                of{' '}
                                                <strong className="font-semibold text-foreground">
                                                    {totalRecords}
                                                </strong>{' '}
                                                entries
                                                {totalRecords !==
                                                    organizationStudents.data
                                                        .length && (
                                                    <span className="ml-1 opacity-80">
                                                        (filtered from{' '}
                                                        {
                                                            organizationStudents
                                                                .data.length
                                                        }{' '}
                                                        total entries)
                                                    </span>
                                                )}
                                            </span>
                                        )}
                                    </div>

                                    {totalPages > 1 && (
                                        <div className="flex items-center gap-1 select-none">
                                            {/* First Page */}
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                className="h-8 w-8 rounded-lg"
                                                onClick={() =>
                                                    setCurrentPage(1)
                                                }
                                                disabled={safeCurrentPage === 1}
                                                title="First page"
                                            >
                                                <ChevronsLeft className="h-3.5 w-3.5" />
                                            </Button>

                                            {/* Previous Page */}
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                className="h-8 w-8 rounded-lg"
                                                onClick={() =>
                                                    setCurrentPage((p) =>
                                                        Math.max(1, p - 1),
                                                    )
                                                }
                                                disabled={safeCurrentPage === 1}
                                                title="Previous page"
                                            >
                                                <ChevronLeft className="h-3.5 w-3.5" />
                                            </Button>

                                            {/* Numeric Page Buttons */}
                                            {paginationRange.map(
                                                (page, idx) => {
                                                    if (page === '...') {
                                                        return (
                                                            <span
                                                                key={`ellipsis-${idx}`}
                                                                className="px-2 font-semibold text-muted-foreground"
                                                            >
                                                                ...
                                                            </span>
                                                        );
                                                    }

                                                    const pageNum =
                                                        Number(page);
                                                    const isActive =
                                                        pageNum ===
                                                        safeCurrentPage;

                                                    return (
                                                        <Button
                                                            key={`page-${pageNum}`}
                                                            variant={
                                                                isActive
                                                                    ? 'default'
                                                                    : 'outline'
                                                            }
                                                            size="sm"
                                                            className={`h-8 w-8 rounded-lg p-0 text-xs font-semibold ${
                                                                isActive
                                                                    ? 'pointer-events-none shadow-xs'
                                                                    : ''
                                                            }`}
                                                            onClick={() =>
                                                                setCurrentPage(
                                                                    pageNum,
                                                                )
                                                            }
                                                        >
                                                            {pageNum}
                                                        </Button>
                                                    );
                                                },
                                            )}

                                            {/* Next Page */}
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                className="h-8 w-8 rounded-lg"
                                                onClick={() =>
                                                    setCurrentPage((p) =>
                                                        Math.min(
                                                            totalPages,
                                                            p + 1,
                                                        ),
                                                    )
                                                }
                                                disabled={
                                                    safeCurrentPage ===
                                                    totalPages
                                                }
                                                title="Next page"
                                            >
                                                <ChevronRight className="h-3.5 w-3.5" />
                                            </Button>

                                            {/* Last Page */}
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                className="h-8 w-8 rounded-lg"
                                                onClick={() =>
                                                    setCurrentPage(totalPages)
                                                }
                                                disabled={
                                                    safeCurrentPage ===
                                                    totalPages
                                                }
                                                title="Last page"
                                            >
                                                <ChevronsRight className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </section>
                ) : (
                    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {events.data.map((event) => (
                            <Link
                                key={event.id}
                                href={showForEvent.url(event.id)}
                                className="group"
                            >
                                <Card className="h-full transition-colors group-hover:border-primary/50">
                                    <CardHeader>
                                        <CardTitle className="flex items-start justify-between gap-3 text-base">
                                            <span>{event.title}</span>
                                            <Badge
                                                variant="outline"
                                                className="capitalize"
                                            >
                                                {event.status}
                                            </Badge>
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-3 text-sm text-muted-foreground">
                                        <div className="flex items-center gap-2">
                                            <CalendarDays className="size-4" />
                                            {eventDate(event)}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Users className="size-4" />
                                            {event.registrations_count ??
                                                0}{' '}
                                            participants
                                        </div>
                                        <p className="font-medium text-foreground">
                                            View participants and statuses →
                                        </p>
                                    </CardContent>
                                </Card>
                            </Link>
                        ))}
                        {events.data.length === 0 && (
                            <Card className="md:col-span-2 xl:col-span-3">
                                <CardContent className="py-12 text-center text-muted-foreground">
                                    No accessible events found.
                                </CardContent>
                            </Card>
                        )}
                    </section>
                )}
            </div>
        </AppLayout>
    );
}
