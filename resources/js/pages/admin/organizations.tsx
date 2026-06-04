import { Head, router } from '@inertiajs/react';
import {
    Building2,
    ShieldCheck,
    Clock,
    Search,
    MoreHorizontal,
    CheckCircle2,
    XCircle,
    Trash2,
    Building,
    GraduationCap,
} from 'lucide-react';
import { useState } from 'react';

import { update as updateOrg, destroy as destroyOrg } from '@/actions/App/Http/Controllers/Admin/OrganizationController';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pagination } from '@/components/pagination';
import { getAllDepartments, getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, OrganizationResource, PaginatedResponse } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Organizations', href: '/admin/organizations' },
];

interface OrganizationsProps {
    organizations: PaginatedResponse<OrganizationResource>;
    stats: { total: number; approved: number; pending: number };
    departmentCounts: Record<string, number>;
    filters: { search: string };
}

const STATUS_STYLES: Record<string, string> = {
    approved: 'bg-green-500/10 text-green-600 border-green-500/20',
    pending: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
    rejected: 'bg-red-500/10 text-red-600 border-red-500/20',
};

export default function Organizations({ organizations, stats, departmentCounts, filters }: OrganizationsProps) {
    const [search, setSearch] = useState(filters.search ?? '');

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/admin/organizations', { search }, { preserveState: true, preserveScroll: true });
    };

    const setStatus = (org: OrganizationResource, status: string) => {
        router.patch(updateOrg.url(org.id), { status }, { preserveScroll: true });
    };

    const remove = (org: OrganizationResource) => {
        router.delete(destroyOrg.url(org.id), { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Organizations Management" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Organizations Management</h2>
                        <p className="text-muted-foreground">Approve, verify, and manage all student organizations.</p>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300">
                                <Building2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Organizations</p>
                                <p className="text-2xl font-black">{stats.total}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-yellow-500/10 text-yellow-600">
                                <Clock className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Pending Approval</p>
                                <p className="text-2xl font-black">{stats.pending}</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-green-500/10 text-green-600">
                                <ShieldCheck className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Approved</p>
                                <p className="text-2xl font-black">{stats.approved}</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Department Cards Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                    {getAllDepartments().map((dept) => {
                        const colors = getDepartmentColors(dept.code);
                        return (
                            <Card key={dept.code} className="border-sidebar-border shadow-sm hover:shadow-md transition-all group">
                                <CardContent className="p-3 flex flex-col items-center text-center gap-2">
                                    <div className={`p-2 rounded-xl ${colors.className} group-hover:scale-110 transition-transform`}>
                                        <GraduationCap className="h-4 w-4" />
                                    </div>
                                    <div className="space-y-0.5">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{dept.code}</p>
                                        <p className="text-lg font-black leading-none">{departmentCounts[dept.code] ?? 0}</p>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>

                {/* Main Table Card */}
                <Card className="border-sidebar-border shadow-sm overflow-hidden">
                    <CardHeader className="border-b py-4 space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Building className="h-5 w-5 text-primary" /> Organization Directory
                                </CardTitle>
                                <CardDescription>A complete list of registered student organizations.</CardDescription>
                            </div>
                            <form onSubmit={submitSearch} className="flex items-center gap-2">
                                <div className="relative w-full md:w-64">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        className="pl-9 h-10 rounded-xl"
                                        placeholder="Search organizations..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                    />
                                </div>
                            </form>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/30">
                                    <TableHead className="font-bold">Organization</TableHead>
                                    <TableHead className="font-bold">Contact Email</TableHead>
                                    <TableHead className="font-bold">Department</TableHead>
                                    <TableHead className="font-bold text-center">Events</TableHead>
                                    <TableHead className="font-bold">Status</TableHead>
                                    <TableHead className="text-right font-bold">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {organizations.data.map((org) => (
                                    <TableRow key={org.id} className="hover:bg-muted/50 transition-colors">
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-9 w-9 rounded-lg border">
                                                    <AvatarImage src={org.logo ?? undefined} />
                                                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                                        {(org.acronym || org.organization_name || org.name).substring(0, 2)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-sm">{org.organization_name || org.name}</span>
                                                    <span className="text-[10px] text-muted-foreground uppercase tracking-widest">{org.acronym ?? '—'}</span>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-muted-foreground">{org.email}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="text-[10px]">{org.department ?? 'N/A'}</Badge>
                                        </TableCell>
                                        <TableCell className="text-center text-sm font-medium">{org.events_count ?? 0}</TableCell>
                                        <TableCell>
                                            <Badge variant="secondary" className={`capitalize ${STATUS_STYLES[org.status] ?? ''}`}>
                                                {org.status}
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
                                                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => setStatus(org, 'approved')}>
                                                        <CheckCircle2 className="h-4 w-4" /> Approve
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => setStatus(org, 'rejected')}>
                                                        <XCircle className="h-4 w-4" /> Reject
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem className="gap-2 cursor-pointer text-destructive" onClick={() => remove(org)}>
                                                        <Trash2 className="h-4 w-4" /> Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {organizations.data.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={6} className="text-center text-muted-foreground py-10">
                                            No organizations found.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                        <div className="p-4 border-t">
                            <Pagination meta={organizations.meta} />
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
