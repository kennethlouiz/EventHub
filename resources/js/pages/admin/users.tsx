import { Head, router } from '@inertiajs/react';
import { Users, Search, MoreHorizontal, UserX, GraduationCap, Building2, Eye, X, AlertTriangle } from 'lucide-react';
import { useState } from 'react';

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
    { title: 'Users', href: '/admin/users' },
];

interface PlatformUser {
    id: number;
    type: 'student' | 'organization';
    name: string;
    email: string;
    role: string;
    department: string | null;
    avatar: string | null;
    status?: string;
    year_level?: string | null;
    course?: string | null;
    section?: string | null;
    student_number?: string | null;
    acronym?: string | null;
    description?: string | null;
}

interface UsersProps {
    users: PlatformUser[];
    stats: { total: number; students: number; organizers: number };
    filters: { search: string };
}

type FilterTab = 'all' | 'students' | 'organizers';

function ProfileModal({ user, onClose }: { user: PlatformUser; onClose: () => void }) {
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
                            <div className="flex items-center gap-2 mt-1">
                                <Badge
                                    variant="secondary"
                                    className={user.role === 'Organizer' ? 'bg-purple-500/10 text-purple-600' : 'bg-blue-500/10 text-blue-600'}
                                >
                                    {user.role}
                                </Badge>
                            </div>
                        </div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg shrink-0" onClick={onClose}>
                        <X className="h-4 w-4" />
                    </Button>
                </div>

                {/* Details */}
                <div className="p-6 space-y-3">
                    {user.department && (
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Department</span>
                            <span className="font-semibold">{user.department}</span>
                        </div>
                    )}
                    {user.student_number && (
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Student No.</span>
                            <span className="font-semibold">{user.student_number}</span>
                        </div>
                    )}
                    {user.year_level && (
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Year Level</span>
                            <span className="font-semibold">{user.year_level}</span>
                        </div>
                    )}
                    {user.course && (
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Course</span>
                            <span className="font-semibold">{user.course}</span>
                        </div>
                    )}
                    {user.section && (
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Section</span>
                            <span className="font-semibold">{user.section}</span>
                        </div>
                    )}
                    {user.acronym && (
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Acronym</span>
                            <span className="font-semibold">{user.acronym}</span>
                        </div>
                    )}
                    {user.description && (
                        <div className="space-y-1 text-sm">
                            <span className="text-muted-foreground">Description</span>
                            <p className="text-foreground text-xs leading-relaxed bg-muted/50 rounded-lg p-3">{user.description}</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function UsersManagement({ users, stats, filters }: UsersProps) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [activeTab, setActiveTab] = useState<FilterTab>('all');
    const [viewingUser, setViewingUser] = useState<PlatformUser | null>(null);
    const [confirmDeleteUser, setConfirmDeleteUser] = useState<PlatformUser | null>(null);

    const handleConfirmDelete = () => {
        if (!confirmDeleteUser) return;
        const user = confirmDeleteUser;
        setConfirmDeleteUser(null);
        router.delete(destroyUser.url({ type: user.type, id: user.id }), { preserveScroll: true });
    };

    const remove = (user: PlatformUser) => {
        setConfirmDeleteUser(user);
    };

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(usersIndex.url(), { search }, { preserveState: true, preserveScroll: true });
    };

    const filteredUsers = users.filter((u) => {
        if (activeTab === 'students' && u.type !== 'student') return false;
        if (activeTab === 'organizers' && u.type !== 'organization') return false;
        if (search.trim()) {
            const q = search.toLowerCase();
            return (
                u.name.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                (u.department && u.department.toLowerCase().includes(q))
            );
        }
        return true;
    });

    const tabs: { key: FilterTab; label: string; count: number }[] = [
        { key: 'all', label: 'All Users', count: stats.total },
        { key: 'students', label: 'Students', count: stats.students },
        { key: 'organizers', label: 'Organizers', count: stats.organizers },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Users" />

            {viewingUser && <ProfileModal user={viewingUser} onClose={() => setViewingUser(null)} />}

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Users</h2>
                        <p className="text-muted-foreground">Manage platform users and roles.</p>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="border-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300">
                                <Users className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Users</p>
                                <p className="text-2xl font-black">{stats.total}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-green-500/10 text-green-600">
                                <GraduationCap className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Students</p>
                                <p className="text-2xl font-black">{stats.students}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-purple-500/10 text-purple-600">
                                <Building2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Organizers</p>
                                <p className="text-2xl font-black">{stats.organizers}</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* User Directory Table */}
                <Card className="border-border shadow-sm overflow-hidden">
                    <CardHeader className="border-b py-4 space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Users className="h-5 w-5 text-primary" /> User Directory
                                </CardTitle>
                                <CardDescription>Manage user accounts and their platform roles.</CardDescription>
                            </div>
                            <form onSubmit={submitSearch} className="flex items-center gap-2">
                                <div className="relative w-full md:w-64">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        className="pl-9 h-10 rounded-xl"
                                        placeholder="Search users..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                    />
                                </div>
                            </form>
                        </div>

                        {/* Filter Tabs */}
                        <div className="flex items-center gap-1 bg-muted/40 rounded-xl p-1 w-fit">
                            {tabs.map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                                        activeTab === tab.key
                                            ? 'bg-background shadow text-foreground'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    {tab.label}
                                    <span className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full ${activeTab === tab.key ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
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
                                    <TableHead className="font-bold">User</TableHead>
                                    <TableHead className="font-bold">Role</TableHead>
                                    <TableHead className="font-bold">Department</TableHead>
                                    <TableHead className="text-right font-bold">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredUsers.map((user) => (
                                    <TableRow key={`${user.type}-${user.id}`} className="hover:bg-muted/50 transition-colors">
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
                                            <Badge
                                                variant="secondary"
                                                className={
                                                    user.role === 'Organizer'
                                                        ? 'bg-purple-500/10 text-purple-600 border-purple-500/20'
                                                        : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                                                }
                                            >
                                                {user.role}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-sm font-medium">{user.department ?? 'N/A'}</TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-48 rounded-xl">
                                                    <DropdownMenuLabel>User Options</DropdownMenuLabel>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => setViewingUser(user)}>
                                                        <Eye className="h-4 w-4" /> View Profile
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem className="gap-2 cursor-pointer text-destructive" onClick={() => remove(user)}>
                                                        <UserX className="h-4 w-4" /> Remove User
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {filteredUsers.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={4} className="text-center text-muted-foreground py-10">
                                            No users found.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                        <div className="p-4 border-t flex items-center justify-between text-xs text-muted-foreground">
                            <span>Showing {filteredUsers.length} of {users.length} users</span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Modal: Confirm Remove User */}
            <Dialog open={Boolean(confirmDeleteUser)} onOpenChange={(open) => !open && setConfirmDeleteUser(null)}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-2">
                            <AlertTriangle className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">Remove User Account?</DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Are you sure you want to remove{' '}
                            <span className="font-semibold text-foreground">{confirmDeleteUser?.name}</span>? This action cannot be undone and will delete all associated profile data.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-center gap-2 mt-4">
                        <Button variant="outline" onClick={() => setConfirmDeleteUser(null)} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDelete} className="rounded-xl">
                            Remove User
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
