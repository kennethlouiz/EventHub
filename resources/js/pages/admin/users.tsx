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
    IdCard,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { index as usersIndex, destroy as destroyUser } from '@/actions/App/Http/Controllers/Admin/UserController';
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

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(usersIndex.url(), { search }, { preserveState: true, preserveScroll: true });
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

    const filteredUsers = useMemo(() => {
        return users.filter((u) => {
            if (activeTab !== 'all' && u.department !== activeTab) {
                return false;
            }
            if (search.trim()) {
                const q = search.toLowerCase();
                return (
                    u.name.toLowerCase().includes(q) ||
                    u.email.toLowerCase().includes(q) ||
                    (u.student_number && u.student_number.toLowerCase().includes(q)) ||
                    (u.course && u.course.toLowerCase().includes(q)) ||
                    (u.department && u.department.toLowerCase().includes(q))
                );
            }
            return true;
        });
    }, [users, activeTab, search]);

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

                {/* Student Directory Table */}
                <Card className="border-border shadow-sm overflow-hidden">
                    <CardHeader className="border-b py-4 space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <GraduationCap className="h-5 w-5 text-primary" /> Student Directory
                                </CardTitle>
                                <CardDescription>Manage student accounts and platform records.</CardDescription>
                            </div>
                            <form onSubmit={submitSearch} className="flex items-center gap-2">
                                <div className="relative w-full md:w-72">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        className="pl-9 h-10 rounded-xl"
                                        placeholder="Search by name, ID, or course..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                    />
                                </div>
                            </form>
                        </div>

                        {/* Filter Tabs */}
                        <div className="flex items-center gap-1 bg-muted/40 rounded-xl p-1 w-fit overflow-x-auto">
                            {tabs.map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveTab(tab.key)}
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
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/30">
                                    <TableHead className="font-bold">Student</TableHead>
                                    <TableHead className="font-bold">Student ID</TableHead>
                                    <TableHead className="font-bold">Department & Course</TableHead>
                                    <TableHead className="font-bold">Year & Section</TableHead>
                                    <TableHead className="text-right font-bold">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredUsers.map((user) => (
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
                                            <div className="flex items-center gap-1.5">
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
                                {filteredUsers.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center text-muted-foreground py-10">
                                            No students found.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                        <div className="p-4 border-t flex items-center justify-between text-xs text-muted-foreground">
                            <span>Showing {filteredUsers.length} of {users.length} students</span>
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
