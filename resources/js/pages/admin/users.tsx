import { Head, router } from '@inertiajs/react';
import {
    GraduationCap,
    Search,
    MoreHorizontal,
    UserX,
    Eye,
    X,
    AlertTriangle,
    UserCheck,
    Building2,
    ArrowUpDown,
    ArrowUp,
    ArrowDown,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Download,
    RotateCcw,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { destroy as destroyUser } from '@/actions/App/Http/Controllers/Admin/UserController';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Students', href: '/admin/users' },
];

interface StudentUser {
    id: number;
    type: 'student';
    name: string;
    email: string;
    role: string;
    department: string | null;
    avatar: string | null;
    year_level?: string | null;
    course?: string | null;
    section?: string | null;
    student_number?: string | null;
    profile_completed_at?: string | null;
}

interface UsersProps {
    users: StudentUser[];
    stats: {
        total: number;
        students: number;
        complete_profiles?: number;
        departments?: number;
    };
    filters: { search: string };
}

type SortColumn = 'student' | 'student_id' | 'department' | 'year_section';
type SortDirection = 'asc' | 'desc';

function ProfileModal({ user, onClose }: { user: StudentUser; onClose: () => void }) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div
                className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="p-6 border-b flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Avatar className="h-14 w-14 rounded-xl border-2 border-border">
                            <AvatarImage src={user.avatar ?? undefined} />
                            <AvatarFallback className="bg-primary/10 text-primary text-lg font-black rounded-xl">
                                {user.name.substring(0, 1)}
                            </AvatarFallback>
                        </Avatar>
                        <div>
                            <h3 className="font-bold text-lg leading-tight">{user.name}</h3>
                            <p className="text-sm text-muted-foreground">{user.email}</p>
                            <div className="flex items-center gap-2 mt-1.5">
                                <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 border-blue-500/20">
                                    Student
                                </Badge>
                                {user.course && (
                                    <Badge variant="outline" className="text-xs">
                                        {user.course}
                                    </Badge>
                                )}
                            </div>
                        </div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg shrink-0" onClick={onClose}>
                        <X className="h-4 w-4" />
                    </Button>
                </div>

                {/* Details */}
                <div className="p-6 space-y-3">
                    {user.student_number && (
                        <div className="flex justify-between text-sm items-center">
                            <span className="text-muted-foreground">Student ID</span>
                            <span className="font-semibold font-mono bg-muted/60 px-2 py-0.5 rounded-md">{user.student_number}</span>
                        </div>
                    )}
                    {user.department && (
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Department</span>
                            <span className="font-semibold">{user.department}</span>
                        </div>
                    )}
                    {user.course && (
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Course / Program</span>
                            <span className="font-semibold">{user.course}</span>
                        </div>
                    )}
                    {user.year_level && (
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Year Level</span>
                            <span className="font-semibold">{user.year_level} Year</span>
                        </div>
                    )}
                    {user.section && (
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Section</span>
                            <span className="font-semibold">Section {user.section}</span>
                        </div>
                    )}
                    <div className="flex justify-between text-sm items-center pt-2 border-t">
                        <span className="text-muted-foreground">Profile Status</span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-600">
                            <UserCheck className="h-3.5 w-3.5" /> Active Student
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function UsersManagement({ users, stats, filters }: UsersProps) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [activeTab, setActiveTab] = useState<string>('all');
    const [pageSize, setPageSize] = useState<number>(10);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [sortColumn, setSortColumn] = useState<SortColumn>('student');
    const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
    const [viewingUser, setViewingUser] = useState<StudentUser | null>(null);
    const [confirmDeleteUser, setConfirmDeleteUser] = useState<StudentUser | null>(null);

    const handleConfirmDelete = () => {
        if (!confirmDeleteUser) return;
        const user = confirmDeleteUser;
        setConfirmDeleteUser(null);
        router.delete(destroyUser.url({ type: user.type, id: user.id }), { preserveScroll: true });
    };

    const remove = (user: StudentUser) => {
        setConfirmDeleteUser(user);
    };

    const handleSort = (column: SortColumn) => {
        if (sortColumn === column) {
            setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortColumn(column);
            setSortDirection('asc');
        }
        setCurrentPage(1);
    };

    const departments = useMemo(() => {
        const unique = Array.from(new Set(users.map((u) => u.department).filter(Boolean))) as string[];
        return unique.sort();
    }, [users]);

    const tabs = useMemo(() => {
        const list = [{ key: 'all', label: 'Students', count: users.length }];
        for (const dept of departments) {
            list.push({
                key: dept,
                label: dept,
                count: users.filter((u) => u.department === dept).length,
            });
        }
        return list;
    }, [users, departments]);

    // Filter and Sort dataset
    const filteredAndSortedUsers = useMemo(() => {
        const q = search.trim().toLowerCase();

        const filtered = users.filter((u) => {
            if (activeTab !== 'all' && u.department !== activeTab) {
                return false;
            }
            if (q) {
                const name = (u.name ?? '').toLowerCase();
                const email = (u.email ?? '').toLowerCase();
                const studentNumber = (u.student_number ?? '').toLowerCase();
                const course = (u.course ?? '').toLowerCase();
                const department = (u.department ?? '').toLowerCase();
                const year = (u.year_level ?? '').toLowerCase();
                const section = (u.section ?? '').toLowerCase();

                return (
                    name.includes(q) ||
                    email.includes(q) ||
                    studentNumber.includes(q) ||
                    course.includes(q) ||
                    department.includes(q) ||
                    year.includes(q) ||
                    section.includes(q)
                );
            }
            return true;
        });

        filtered.sort((a, b) => {
            let result = 0;
            if (sortColumn === 'student') {
                result = (a.name ?? '').localeCompare(b.name ?? '', undefined, { sensitivity: 'base' });
                if (result === 0) {
                    result = (a.email ?? '').localeCompare(b.email ?? '', undefined, { sensitivity: 'base' });
                }
            } else if (sortColumn === 'student_id') {
                const idA = a.student_number ?? '';
                const idB = b.student_number ?? '';
                result = idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
            } else if (sortColumn === 'department') {
                const deptA = a.department ?? '';
                const deptB = b.department ?? '';
                result = deptA.localeCompare(deptB, undefined, { sensitivity: 'base' });
                if (result === 0) {
                    result = (a.course ?? '').localeCompare(b.course ?? '', undefined, { sensitivity: 'base' });
                }
            } else if (sortColumn === 'year_section') {
                const yrA = a.year_level ?? '';
                const yrB = b.year_level ?? '';
                result = yrA.localeCompare(yrB, undefined, { numeric: true, sensitivity: 'base' });
                if (result === 0) {
                    result = (a.section ?? '').localeCompare(b.section ?? '', undefined, { sensitivity: 'base' });
                }
            }

            return sortDirection === 'asc' ? result : -result;
        });

        return filtered;
    }, [users, activeTab, search, sortColumn, sortDirection]);

    // Pagination calculations
    const totalRecords = filteredAndSortedUsers.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

    const startIndex = (safeCurrentPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, totalRecords);
    const paginatedUsers = useMemo(() => {
        return filteredAndSortedUsers.slice(startIndex, endIndex);
    }, [filteredAndSortedUsers, startIndex, endIndex]);

    // Pagination numbers list
    const paginationRange = useMemo(() => {
        if (totalPages <= 7) {
            return Array.from({ length: totalPages }, (_, i) => i + 1);
        }
        if (safeCurrentPage <= 4) {
            return [1, 2, 3, 4, 5, '...', totalPages];
        }
        if (safeCurrentPage >= totalPages - 3) {
            return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
        }
        return [1, '...', safeCurrentPage - 1, safeCurrentPage, safeCurrentPage + 1, '...', totalPages];
    }, [totalPages, safeCurrentPage]);

    // CSV Export
    const exportToCsv = () => {
        if (filteredAndSortedUsers.length === 0) return;

        const headers = ['Name', 'Email', 'Student ID', 'Department', 'Course', 'Year Level', 'Section'];
        const rows = filteredAndSortedUsers.map((u) => [
            u.name ?? '',
            u.email ?? '',
            u.student_number ?? '',
            u.department ?? '',
            u.course ?? '',
            u.year_level ? `${u.year_level} Year` : '',
            u.section ? `Sec ${u.section}` : '',
        ]);

        const csvContent = [
            headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
            ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
        ].join('\r\n');

        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `cspc-students-directory-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const resetFilters = () => {
        setSearch('');
        setActiveTab('all');
        setCurrentPage(1);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Students" />

            {viewingUser && <ProfileModal user={viewingUser} onClose={() => setViewingUser(null)} />}

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Students</h2>
                        <p className="text-muted-foreground">Manage student accounts and academic records.</p>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="border-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300">
                                <GraduationCap className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Students</p>
                                <p className="text-2xl font-black">{stats.students ?? stats.total}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-green-500/10 text-green-600">
                                <UserCheck className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Complete Profiles</p>
                                <p className="text-2xl font-black">{stats.complete_profiles ?? stats.students}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-purple-500/10 text-purple-600">
                                <Building2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Departments</p>
                                <p className="text-2xl font-black">{stats.departments ?? departments.length}</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Student Directory DataTable */}
                <Card className="border-border shadow-sm overflow-hidden">
                    <CardHeader className="border-b py-4 space-y-4">
                        {/* Title & Description */}
                        <div>
                            <CardTitle className="text-md flex items-center gap-2">
                                <GraduationCap className="h-5 w-5 text-primary" /> Student Directory
                            </CardTitle>
                            <CardDescription>Manage student accounts and platform records.</CardDescription>
                        </div>

                        {/* Filter Tabs by Department */}
                        <div className="flex items-center gap-1 bg-muted/40 rounded-xl p-1 w-fit max-w-full overflow-x-auto">
                            {tabs.map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => {
                                        setActiveTab(tab.key);
                                        setCurrentPage(1);
                                    }}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 ${
                                        activeTab === tab.key
                                            ? 'bg-background shadow text-foreground'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    {tab.label}
                                    <span
                                        className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full ${
                                            activeTab === tab.key
                                                ? 'bg-primary/10 text-primary'
                                                : 'bg-muted text-muted-foreground'
                                        }`}
                                    >
                                        {tab.count}
                                    </span>
                                </button>
                            ))}
                        </div>

                        {/* DataTables Controls Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t">
                            {/* Page size selector & CSV export */}
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
                                    <span>Show</span>
                                    <Select
                                        value={String(pageSize)}
                                        onValueChange={(val) => {
                                            setPageSize(Number(val));
                                            setCurrentPage(1);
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
                                    disabled={filteredAndSortedUsers.length === 0}
                                    className="h-8 gap-1.5 text-xs font-semibold rounded-lg"
                                    title="Export filtered students to CSV"
                                >
                                    <Download className="h-3.5 w-3.5 text-emerald-500" />
                                    <span>Export CSV</span>
                                </Button>
                            </div>

                            {/* Search box */}
                            <div className="relative w-full sm:w-72">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    className="pl-9 pr-8 h-8 text-xs rounded-lg"
                                    placeholder="Search by name, ID, or course..."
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
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                        title="Clear search"
                                    >
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>
                    </CardHeader>

                    {/* Table Area */}
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-muted/30">
                                        {/* Sortable: Student */}
                                        <TableHead
                                            className="font-bold cursor-pointer select-none hover:bg-muted/60 transition-colors"
                                            onClick={() => handleSort('student')}
                                            title="Click to sort by Student name"
                                        >
                                            <div className="flex items-center gap-1.5">
                                                <span>Student</span>
                                                {sortColumn === 'student' ? (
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

                                        {/* Sortable: Student ID */}
                                        <TableHead
                                            className="font-bold cursor-pointer select-none hover:bg-muted/60 transition-colors"
                                            onClick={() => handleSort('student_id')}
                                            title="Click to sort by Student ID"
                                        >
                                            <div className="flex items-center gap-1.5">
                                                <span>Student ID</span>
                                                {sortColumn === 'student_id' ? (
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

                                        {/* Sortable: Department & Course */}
                                        <TableHead
                                            className="font-bold cursor-pointer select-none hover:bg-muted/60 transition-colors"
                                            onClick={() => handleSort('department')}
                                            title="Click to sort by Department & Course"
                                        >
                                            <div className="flex items-center gap-1.5">
                                                <span>Department & Course</span>
                                                {sortColumn === 'department' ? (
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

                                        {/* Sortable: Year & Section */}
                                        <TableHead
                                            className="font-bold cursor-pointer select-none hover:bg-muted/60 transition-colors"
                                            onClick={() => handleSort('year_section')}
                                            title="Click to sort by Year Level & Section"
                                        >
                                            <div className="flex items-center gap-1.5">
                                                <span>Year & Section</span>
                                                {sortColumn === 'year_section' ? (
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
                                    {paginatedUsers.map((user) => (
                                        <TableRow key={`student-${user.id}`} className="hover:bg-muted/50 transition-colors">
                                            <TableCell>
                                                <div className="flex items-center gap-3">
                                                    <Avatar className="h-9 w-9 rounded-full border">
                                                        <AvatarImage src={user.avatar ?? undefined} />
                                                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                                            {user.name.substring(0, 1)}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div className="flex flex-col">
                                                        <span className="font-bold text-sm">{user.name}</span>
                                                        <span className="text-xs text-muted-foreground">{user.email}</span>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {user.student_number ? (
                                                    <span className="font-mono text-xs bg-muted/60 px-2 py-1 rounded-md font-semibold text-foreground">
                                                        {user.student_number}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground italic">Not set</span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    {user.course && (
                                                        <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs">
                                                            {user.course}
                                                        </Badge>
                                                    )}
                                                    <span className="text-xs text-muted-foreground font-medium">
                                                        {user.department ?? 'N/A'}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-sm font-medium">
                                                {user.year_level || user.section ? (
                                                    <span>
                                                        {user.year_level ? `${user.year_level} Year` : ''}
                                                        {user.year_level && user.section ? ' • ' : ''}
                                                        {user.section ? `Sec ${user.section}` : ''}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">N/A</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                                                            <MoreHorizontal className="h-4 w-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end" className="w-48 rounded-xl">
                                                        <DropdownMenuLabel>Student Options</DropdownMenuLabel>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => setViewingUser(user)}>
                                                            <Eye className="h-4 w-4" /> View Profile
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem className="gap-2 cursor-pointer text-destructive" onClick={() => remove(user)}>
                                                            <UserX className="h-4 w-4" /> Remove Student
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    ))}

                                    {/* Empty State */}
                                    {paginatedUsers.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={5} className="py-12 text-center">
                                                <div className="flex flex-col items-center justify-center space-y-3">
                                                    <div className="p-3 rounded-full bg-muted text-muted-foreground">
                                                        <Search className="h-6 w-6" />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <p className="font-semibold text-sm">No matching students found</p>
                                                        <p className="text-xs text-muted-foreground max-w-sm">
                                                            {search.trim() || activeTab !== 'all'
                                                                ? 'No student accounts match your filter or search criteria.'
                                                                : 'No student accounts are currently registered on the platform.'}
                                                        </p>
                                                    </div>
                                                    {(search.trim() || activeTab !== 'all') && (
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
                            {/* Information label */}
                            <div>
                                {totalRecords === 0 ? (
                                    <span>Showing 0 to 0 of 0 entries</span>
                                ) : (
                                    <span>
                                        Showing <strong className="font-semibold text-foreground">{startIndex + 1}</strong> to{' '}
                                        <strong className="font-semibold text-foreground">{endIndex}</strong> of{' '}
                                        <strong className="font-semibold text-foreground">{totalRecords}</strong> entries
                                        {totalRecords !== users.length && (
                                            <span className="ml-1 opacity-80">
                                                (filtered from {users.length} total entries)
                                            </span>
                                        )}
                                    </span>
                                )}
                            </div>

                            {/* Pagination Controls */}
                            {totalPages > 1 && (
                                <div className="flex items-center gap-1 select-none">
                                    {/* First Page */}
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8 rounded-lg"
                                        onClick={() => setCurrentPage(1)}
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
                                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                        disabled={safeCurrentPage === 1}
                                        title="Previous page"
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" />
                                    </Button>

                                    {/* Numeric Page Buttons */}
                                    {paginationRange.map((page, idx) => {
                                        if (page === '...') {
                                            return (
                                                <span key={`ellipsis-${idx}`} className="px-2 text-muted-foreground font-semibold">
                                                    ...
                                                </span>
                                            );
                                        }

                                        const pageNum = Number(page);
                                        const isActive = pageNum === safeCurrentPage;

                                        return (
                                            <Button
                                                key={`page-${pageNum}`}
                                                variant={isActive ? 'default' : 'outline'}
                                                size="sm"
                                                className={`h-8 w-8 p-0 rounded-lg text-xs font-semibold ${
                                                    isActive ? 'pointer-events-none shadow-xs' : ''
                                                }`}
                                                onClick={() => setCurrentPage(pageNum)}
                                            >
                                                {pageNum}
                                            </Button>
                                        );
                                    })}

                                    {/* Next Page */}
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8 rounded-lg"
                                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                        disabled={safeCurrentPage === totalPages}
                                        title="Next page"
                                    >
                                        <ChevronRight className="h-3.5 w-3.5" />
                                    </Button>

                                    {/* Last Page */}
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8 rounded-lg"
                                        onClick={() => setCurrentPage(totalPages)}
                                        disabled={safeCurrentPage === totalPages}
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

            {/* Modal: Confirm Remove Student */}
            <Dialog open={Boolean(confirmDeleteUser)} onOpenChange={(open) => !open && setConfirmDeleteUser(null)}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-2">
                            <AlertTriangle className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">Remove Student Account?</DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Are you sure you want to remove{' '}
                            <span className="font-semibold text-foreground">{confirmDeleteUser?.name}</span>? This action cannot be undone and will delete all associated student records.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-center gap-2 mt-4">
                        <Button variant="outline" onClick={() => setConfirmDeleteUser(null)} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDelete} className="rounded-xl">
                            Remove Student
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
