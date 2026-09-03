import { Head, router } from '@inertiajs/react';
import {
    Building2,
    Search,
    MoreHorizontal,
    Trash2,
    Building,
    GraduationCap,
    Eye,
    X,
} from 'lucide-react';
import { useState } from 'react';

import { destroy as destroyOrg } from '@/actions/App/Http/Controllers/Admin/OrganizationController';
import { Pagination } from '@/components/pagination';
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
import { getAllDepartments, getDepartmentColors, getDepartmentLabel } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, OrganizationResource, PaginatedResponse } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Organizations', href: '/admin/organizations' },
];

interface OrganizationsProps {
    organizations: PaginatedResponse<OrganizationResource>;
    stats: { total: number };
    departmentCounts: Record<string, number>;
    filters: { search: string };
}

function OrganizationProfileModal({
    org,
    onClose,
}: {
    org: OrganizationResource;
    onClose: () => void;
}) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="p-6 border-b flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Avatar className="h-16 w-16 rounded-2xl border-2 border-border">
                            <AvatarImage src={org.logo ?? undefined} />
                            <AvatarFallback className="bg-primary/10 text-primary text-xl font-black rounded-2xl">
                                {(org.acronym || org.name).substring(0, 2)}
                            </AvatarFallback>
                        </Avatar>
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <h3 className="font-bold text-xl leading-tight">
                                    {org.name}
                                </h3>
                                {org.acronym && (
                                    <Badge variant="secondary" className="font-bold">
                                        {org.acronym}
                                    </Badge>
                                )}
                            </div>
                            <p className="text-sm text-muted-foreground">
                                {org.email}
                            </p>
                            {org.department && (
                                <Badge variant="outline" className="text-[10px]">
                                    {getDepartmentLabel(org.department)}
                                </Badge>
                            )}
                        </div>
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

                {/* Details */}
                <div className="p-6 space-y-4 text-sm">
                    <div className="grid grid-cols-2 gap-4 bg-muted/40 p-4 rounded-xl border border-border/50">
                        <div>
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                                Events Hosted
                            </span>
                            <span className="text-xl font-black">
                                {org.events_count ?? 0}
                            </span>
                        </div>
                        <div>
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                                Department
                            </span>
                            <span className="text-sm font-bold">
                                {org.department ? getDepartmentLabel(org.department) : 'N/A'}
                            </span>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center py-1 border-b border-border/40">
                            <span className="text-muted-foreground">Contact Email</span>
                            <span className="font-semibold">{org.email}</span>
                        </div>
                        {org.acronym && (
                            <div className="flex justify-between items-center py-1 border-b border-border/40">
                                <span className="text-muted-foreground">Acronym</span>
                                <span className="font-semibold">{org.acronym}</span>
                            </div>
                        )}
                        {org.created_at && (
                            <div className="flex justify-between items-center py-1 border-b border-border/40">
                                <span className="text-muted-foreground">Registered On</span>
                                <span className="font-semibold">
                                    {new Date(org.created_at).toLocaleDateString()}
                                </span>
                            </div>
                        )}
                    </div>

                    {org.description && (
                        <div className="space-y-1 pt-1">
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                About Organization
                            </span>
                            <p className="text-foreground text-xs leading-relaxed bg-muted/50 rounded-xl p-3.5 border border-border/40">
                                {org.description}
                            </p>
                        </div>
                    )}
                </div>

                {/* Modal Footer */}
                <div className="p-4 bg-muted/20 border-t border-border flex items-center justify-end">
                    <Button variant="outline" size="sm" className="rounded-xl" onClick={onClose}>
                        Close
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default function Organizations({ organizations, stats, departmentCounts, filters }: OrganizationsProps) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [selectedDept, setSelectedDept] = useState<string>('all');
    const [viewingOrg, setViewingOrg] = useState<OrganizationResource | null>(null);

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/admin/organizations', { search }, { preserveState: true, preserveScroll: true });
    };

    const remove = (org: OrganizationResource) => {
        router.delete(destroyOrg.url(org.id), { preserveScroll: true });
    };

    const filteredOrganizations = organizations.data.filter((org) => {
        if (selectedDept !== 'all' && org.department !== selectedDept) return false;
        if (search.trim()) {
            const q = search.toLowerCase();
            return (
                org.name.toLowerCase().includes(q) ||
                (org.acronym && org.acronym.toLowerCase().includes(q)) ||
                (org.email && org.email.toLowerCase().includes(q)) ||
                (org.department && org.department.toLowerCase().includes(q))
            );
        }
        return true;
    });

    const departments = getAllDepartments();

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Organizations Management" />

            {viewingOrg && (
                <OrganizationProfileModal
                    org={viewingOrg}
                    onClose={() => setViewingOrg(null)}
                />
            )}

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Organizations Management</h2>
                        <p className="text-muted-foreground">View and manage all registered student organizations.</p>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="border-border shadow-sm col-span-1 md:col-span-3">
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
                </div>

                {/* Department Cards Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                    {departments.map((dept) => {
                        const colors = getDepartmentColors(dept.code);
                        const isSelected = selectedDept === dept.code;
                        return (
                            <Card
                                key={dept.code}
                                className={`border-border shadow-sm hover:shadow-md transition-all cursor-pointer group ${isSelected ? 'ring-2 ring-primary' : ''}`}
                                onClick={() => setSelectedDept(isSelected ? 'all' : dept.code)}
                            >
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
                <Card className="border-border shadow-sm overflow-hidden">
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

                        {/* Filter Tabs by Department */}
                        <div className="flex flex-wrap items-center gap-1 bg-muted/40 rounded-xl p-1 w-fit">
                            <button
                                type="button"
                                onClick={() => setSelectedDept('all')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                                    selectedDept === 'all'
                                        ? 'bg-background shadow text-foreground'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                All Organizations
                                <span className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full ${selectedDept === 'all' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                    {stats.total}
                                </span>
                            </button>
                            {departments.map((dept) => (
                                <button
                                    key={dept.code}
                                    type="button"
                                    onClick={() => setSelectedDept(dept.code)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                                        selectedDept === dept.code
                                            ? 'bg-background shadow text-foreground'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    {dept.code}
                                    <span className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full ${selectedDept === dept.code ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                        {departmentCounts[dept.code] ?? 0}
                                    </span>
                                </button>
                            ))}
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
                                    <TableHead className="text-right font-bold">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredOrganizations.map((org) => (
                                    <TableRow key={org.id} className="hover:bg-muted/50 transition-colors">
                                        <TableCell>
                                            <div
                                                className="flex items-center gap-3 cursor-pointer group"
                                                onClick={() => setViewingOrg(org)}
                                            >
                                                <Avatar className="h-9 w-9 rounded-lg border group-hover:border-primary/50 transition-colors">
                                                    <AvatarImage src={org.logo ?? undefined} />
                                                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                                        {(org.acronym || org.name).substring(0, 2)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-sm group-hover:text-primary transition-colors">{org.name}</span>
                                                    <span className="text-[10px] text-muted-foreground uppercase tracking-widest">{org.acronym ?? '—'}</span>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-muted-foreground">{org.email}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="text-[10px]">
                                                {org.department ? getDepartmentLabel(org.department) : 'N/A'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-center text-sm font-medium">{org.events_count ?? 0}</TableCell>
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
                                                    <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => setViewingOrg(org)}>
                                                        <Eye className="h-4 w-4" /> View Profile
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
                                {filteredOrganizations.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center text-muted-foreground py-10">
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
