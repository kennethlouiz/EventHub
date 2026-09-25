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
    CheckCircle2,
    Clock,
    XCircle,
    Check,
    ArrowRight,
    FileEdit,
    ShieldAlert,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { destroy as destroyOrg } from '@/actions/App/Http/Controllers/Admin/OrganizationController';
import {
    approve as approveUpdateRequest,
    reject as rejectUpdateRequest,
} from '@/actions/App/Http/Controllers/Admin/OrganizationUpdateRequestController';
import { Pagination } from '@/components/pagination';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from '@/components/ui/card';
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
import { Label } from '@/components/ui/label';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import {
    getAllDepartments,
    getDepartmentColors,
    getOrganizationAffiliationLabel,
} from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type {
    BreadcrumbItem,
    OrganizationPendingUpdateRequest,
    OrganizationResource,
    PaginatedResponse,
} from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Organizations', href: '/admin/organizations' },
];

interface OrganizationsProps {
    organizations: PaginatedResponse<OrganizationResource>;
    stats: {
        total: number;
        approved?: number;
        pending?: number;
        rejected?: number;
    };
    pendingUpdateRequests?: OrganizationPendingUpdateRequest[];
    departmentCounts: Record<string, number>;
    institutionalCount?: number;
    filters: {
        search: string;
        department?: string;
        status?: string;
    };
}

function OrganizationProfileModal({
    org,
    onClose,
    onStatusChange,
}: {
    org: OrganizationResource;
    onClose: () => void;
    onStatusChange: (
        org: OrganizationResource,
        status: 'approved' | 'rejected' | 'pending',
    ) => void;
}) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="mx-4 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-4 border-b p-6">
                    <div className="flex items-center gap-4">
                        <Avatar className="h-16 w-16 rounded-2xl border-2 border-border">
                            <AvatarImage src={org.logo ?? undefined} />
                            <AvatarFallback className="rounded-2xl bg-primary/10 text-xl font-black text-primary">
                                {(org.acronym || org.name).substring(0, 2)}
                            </AvatarFallback>
                        </Avatar>
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-xl leading-tight font-bold">
                                    {org.name}
                                </h3>
                                {org.acronym && (
                                    <Badge
                                        variant="secondary"
                                        className="font-bold"
                                    >
                                        {org.acronym}
                                    </Badge>
                                )}
                            </div>
                            <p className="text-sm text-muted-foreground">
                                {org.email}
                            </p>
                            <div className="flex items-center gap-2 pt-0.5">
                                <Badge
                                    variant="outline"
                                    className="text-[10px]"
                                >
                                    {getOrganizationAffiliationLabel(
                                        org.affiliation_type,
                                        org.department,
                                    )}
                                </Badge>
                                {org.status === 'approved' && (
                                    <Badge className="gap-1 border-emerald-500/30 bg-emerald-500/15 text-[10px] text-emerald-700 dark:text-emerald-400">
                                        <CheckCircle2 className="h-3 w-3" />{' '}
                                        Approved
                                    </Badge>
                                )}
                                {org.status === 'pending' && (
                                    <Badge className="gap-1 border-amber-500/30 bg-amber-500/15 text-[10px] text-amber-700 dark:text-amber-400">
                                        <Clock className="h-3 w-3" /> Pending
                                        Review
                                    </Badge>
                                )}
                                {org.status === 'rejected' && (
                                    <Badge className="gap-1 border-destructive/30 bg-destructive/15 text-[10px] text-destructive">
                                        <XCircle className="h-3 w-3" /> Rejected
                                    </Badge>
                                )}
                            </div>
                        </div>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 rounded-lg"
                        onClick={onClose}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </div>

                {/* Details */}
                <div className="space-y-4 p-6 text-sm">
                    <div className="grid grid-cols-2 gap-4 rounded-xl border border-border/50 bg-muted/40 p-4">
                        <div>
                            <span className="block text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                Events Hosted
                            </span>
                            <span className="text-xl font-black">
                                {org.events_count ?? 0}
                            </span>
                        </div>
                        <div>
                            <span className="block text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                Affiliation
                            </span>
                            <span className="text-sm font-bold">
                                {getOrganizationAffiliationLabel(
                                    org.affiliation_type,
                                    org.department,
                                )}
                            </span>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between border-b border-border/40 py-1">
                            <span className="text-muted-foreground">
                                Contact Email
                            </span>
                            <span className="font-semibold">{org.email}</span>
                        </div>
                        {org.acronym && (
                            <div className="flex items-center justify-between border-b border-border/40 py-1">
                                <span className="text-muted-foreground">
                                    Acronym
                                </span>
                                <span className="font-semibold">
                                    {org.acronym}
                                </span>
                            </div>
                        )}
                        {org.office_location && (
                            <div className="flex items-center justify-between border-b border-border/40 py-1">
                                <span className="text-muted-foreground">
                                    Office Location
                                </span>
                                <span className="max-w-[60%] truncate text-right font-semibold">
                                    {org.office_location}
                                </span>
                            </div>
                        )}
                        {org.created_at && (
                            <div className="flex items-center justify-between border-b border-border/40 py-1">
                                <span className="text-muted-foreground">
                                    Registered On
                                </span>
                                <span className="font-semibold">
                                    {new Date(
                                        org.created_at,
                                    ).toLocaleDateString()}
                                </span>
                            </div>
                        )}
                    </div>

                    {org.description && (
                        <div className="space-y-1 pt-1">
                            <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                About Organization
                            </span>
                            <p className="rounded-xl border border-border/40 bg-muted/50 p-3.5 text-xs leading-relaxed text-foreground">
                                {org.description}
                            </p>
                        </div>
                    )}
                </div>

                {/* Actions Footer */}
                <div className="flex items-center justify-between gap-3 border-t bg-muted/20 p-4">
                    <div className="flex items-center gap-2">
                        {org.status !== 'approved' && (
                            <Button
                                size="sm"
                                className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                                onClick={() => {
                                    onStatusChange(org, 'approved');
                                    onClose();
                                }}
                            >
                                <Check className="h-4 w-4" /> Approve
                            </Button>
                        )}
                        {org.status !== 'rejected' && (
                            <Button
                                size="sm"
                                variant="outline"
                                className="gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10"
                                onClick={() => {
                                    onStatusChange(org, 'rejected');
                                    onClose();
                                }}
                            >
                                <XCircle className="h-4 w-4" /> Reject
                            </Button>
                        )}
                    </div>
                    <Button variant="outline" size="sm" onClick={onClose}>
                        Close
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default function Organizations({
    organizations,
    stats,
    pendingUpdateRequests = [],
    departmentCounts,
    institutionalCount = 0,
    filters,
}: OrganizationsProps) {
    const [activeTab, setActiveTab] = useState<'organizations' | 'requests'>(
        'organizations',
    );
    const [confirmApproveRequest, setConfirmApproveRequest] =
        useState<OrganizationPendingUpdateRequest | null>(null);
    const [rejectingRequest, setRejectingRequest] =
        useState<OrganizationPendingUpdateRequest | null>(null);
    const [rejectionNotes, setRejectionNotes] = useState('');
    const [isProcessingRequest, setIsProcessingRequest] = useState(false);

    const pendingRequests = pendingUpdateRequests ?? [];
    const pendingRequestsCount = pendingRequests.length;

    const handleApproveRequest = () => {
        if (!confirmApproveRequest) return;
        setIsProcessingRequest(true);
        router.patch(
            approveUpdateRequest.url({
                updateRequest: confirmApproveRequest.id,
            }),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setConfirmApproveRequest(null);
                    toast.success(
                        'Organization update request approved and details updated.',
                    );
                },
                onFinish: () => setIsProcessingRequest(false),
            },
        );
    };

    const handleRejectRequest = () => {
        if (!rejectingRequest) return;
        setIsProcessingRequest(true);
        router.patch(
            rejectUpdateRequest.url({ updateRequest: rejectingRequest.id }),
            {
                admin_notes: rejectionNotes,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRejectingRequest(null);
                    setRejectionNotes('');
                    toast.success('Organization update request rejected.');
                },
                onFinish: () => setIsProcessingRequest(false),
            },
        );
    };

    const [search, setSearch] = useState(filters.search || '');
    const selectedDept = filters.department || 'all';
    const selectedStatus =
        (filters.status as 'all' | 'pending' | 'approved' | 'rejected') ||
        'all';
    const [viewingOrg, setViewingOrg] = useState<OrganizationResource | null>(
        null,
    );

    useEffect(() => {
        setSearch(filters.search || '');
    }, [filters.search]);

    const updateFilters = (newParams: {
        search?: string;
        department?: string;
        status?: string;
    }) => {
        const query: Record<string, string> = {};

        const nextSearch =
            newParams.search !== undefined ? newParams.search : search;
        const nextDept =
            newParams.department !== undefined
                ? newParams.department
                : selectedDept;
        const nextStatus =
            newParams.status !== undefined ? newParams.status : selectedStatus;

        if (nextSearch.trim()) {
            query.search = nextSearch.trim();
        }
        if (nextDept && nextDept !== 'all') {
            query.department = nextDept;
        }
        if (nextStatus && nextStatus !== 'all') {
            query.status = nextStatus;
        }

        router.get('/admin/organizations', query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        updateFilters({ search });
    };

    const clearSearch = () => {
        setSearch('');
        updateFilters({ search: '' });
    };

    const resetFilters = () => {
        setSearch('');
        updateFilters({ search: '', department: 'all', status: 'all' });
    };

    const hasActiveFilters =
        selectedDept !== 'all' ||
        selectedStatus !== 'all' ||
        Boolean(search.trim());

    const handleStatusChange = (
        org: OrganizationResource,
        status: 'approved' | 'rejected' | 'pending',
    ) => {
        router.patch(
            `/admin/organizations/${org.id}`,
            { status },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(
                        `Organization ${status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'status updated'}.`,
                    );
                },
            },
        );
    };

    const remove = (org: OrganizationResource) => {
        if (
            !confirm(
                `Are you sure you want to remove ${org.name}? This cannot be undone.`,
            )
        ) {
            return;
        }

        router.delete(destroyOrg({ organization: org.id }).url, {
            onSuccess: () => toast.success('Organization removed successfully'),
        });
    };

    const orgList = organizations.data;

    const departments = getAllDepartments();
    const pendingCount = stats.pending ?? 0;
    const approvedCount = stats.approved ?? 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Organizations Management" />

            {viewingOrg && (
                <OrganizationProfileModal
                    org={viewingOrg}
                    onClose={() => setViewingOrg(null)}
                    onStatusChange={handleStatusChange}
                />
            )}

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">
                            Organizations Management
                        </h2>
                        <p className="text-muted-foreground">
                            Review, approve, and manage registered campus
                            organizations.
                        </p>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card
                        className={`cursor-pointer border-border shadow-sm transition-all hover:shadow-md ${selectedStatus === 'all' && activeTab === 'organizations' ? 'ring-2 ring-primary' : ''}`}
                        onClick={() => {
                            setActiveTab('organizations');
                            updateFilters({ status: 'all' });
                        }}
                    >
                        <CardContent className="flex items-center gap-4 p-5">
                            <div className="rounded-2xl bg-blue-950/10 p-3 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300">
                                <Building2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                    Total Organizations
                                </p>
                                <p className="text-2xl font-black">
                                    {stats.total}
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        className={`cursor-pointer border-border shadow-sm transition-all hover:shadow-md ${selectedStatus === 'pending' && activeTab === 'organizations' ? 'ring-2 ring-amber-500' : ''} ${pendingCount > 0 ? 'border-amber-500/40 bg-amber-500/5' : ''}`}
                        onClick={() => {
                            setActiveTab('organizations');
                            updateFilters({
                                status:
                                    selectedStatus === 'pending'
                                        ? 'all'
                                        : 'pending',
                            });
                        }}
                    >
                        <CardContent className="flex items-center gap-4 p-5">
                            <div className="rounded-2xl bg-amber-500/15 p-3 text-amber-700 dark:text-amber-400">
                                <Clock className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                    Pending Registrations
                                </p>
                                <div className="flex items-center gap-2">
                                    <p className="text-2xl font-black text-amber-600 dark:text-amber-400">
                                        {pendingCount}
                                    </p>
                                    {pendingCount > 0 && (
                                        <Badge
                                            variant="outline"
                                            className="border-amber-500/30 bg-amber-500/10 text-[10px] font-bold text-amber-600"
                                        >
                                            Needs Review
                                        </Badge>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        className={`cursor-pointer border-border shadow-sm transition-all hover:shadow-md ${selectedStatus === 'approved' && activeTab === 'organizations' ? 'ring-2 ring-emerald-500' : ''}`}
                        onClick={() => {
                            setActiveTab('organizations');
                            updateFilters({
                                status:
                                    selectedStatus === 'approved'
                                        ? 'all'
                                        : 'approved',
                            });
                        }}
                    >
                        <CardContent className="flex items-center gap-4 p-5">
                            <div className="rounded-2xl bg-emerald-500/15 p-3 text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                    Approved
                                </p>
                                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                                    {approvedCount}
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        className={`cursor-pointer border-border shadow-sm transition-all hover:shadow-md ${activeTab === 'requests' ? 'ring-2 ring-primary' : ''} ${pendingRequestsCount > 0 ? 'border-amber-500/40 bg-amber-500/5' : ''}`}
                        onClick={() => setActiveTab('requests')}
                    >
                        <CardContent className="flex items-center gap-4 p-5">
                            <div className="rounded-2xl bg-purple-500/15 p-3 text-purple-700 dark:text-purple-400">
                                <FileEdit className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                    Update Requests
                                </p>
                                <div className="flex items-center gap-2">
                                    <p className="text-2xl font-black text-purple-600 dark:text-purple-400">
                                        {pendingRequestsCount}
                                    </p>
                                    {pendingRequestsCount > 0 && (
                                        <Badge
                                            variant="outline"
                                            className="border-amber-500/30 bg-amber-500/10 text-[10px] font-bold text-amber-600"
                                        >
                                            Awaiting Review
                                        </Badge>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Tab Navigation */}
                <div className="flex items-center gap-2 border-b border-border pb-3">
                    <button
                        type="button"
                        onClick={() => setActiveTab('organizations')}
                        className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                            activeTab === 'organizations'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                        }`}
                    >
                        <Building2 className="h-4 w-4" />
                        All Organizations
                        <Badge
                            variant={
                                activeTab === 'organizations'
                                    ? 'secondary'
                                    : 'outline'
                            }
                            className="ml-1 text-xs"
                        >
                            {stats.total}
                        </Badge>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('requests')}
                        className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                            activeTab === 'requests'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                        }`}
                    >
                        <FileEdit className="h-4 w-4" />
                        Pending Update Requests
                        {pendingRequestsCount > 0 && (
                            <Badge className="ml-1 bg-amber-500 text-xs font-bold text-white hover:bg-amber-600">
                                {pendingRequestsCount}
                            </Badge>
                        )}
                    </button>
                </div>

                {activeTab === 'organizations' && (
                    <>
                        {/* Department Cards Grid */}
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                            {departments.map((dept) => {
                                const colors = getDepartmentColors(dept.code);
                                const isSelected = selectedDept === dept.code;
                                return (
                                    <Card
                                        key={dept.code}
                                        className={`group cursor-pointer border-border shadow-sm transition-all hover:shadow-md ${isSelected ? 'ring-2 ring-primary' : ''}`}
                                        onClick={() =>
                                            updateFilters({
                                                department: isSelected
                                                    ? 'all'
                                                    : dept.code,
                                            })
                                        }
                                    >
                                        <CardContent className="flex flex-col items-center gap-2 p-3 text-center">
                                            <div
                                                className={`rounded-xl p-2 ${colors.className} transition-transform group-hover:scale-110`}
                                            >
                                                <GraduationCap className="h-4 w-4" />
                                            </div>
                                            <div className="space-y-0.5">
                                                <p className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                                                    {dept.code}
                                                </p>
                                                <p className="text-lg leading-none font-black">
                                                    {departmentCounts[
                                                        dept.code
                                                    ] ?? 0}
                                                </p>
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                            <Card
                                className={`group cursor-pointer border-border shadow-sm transition-all hover:shadow-md ${selectedDept === 'institutional' ? 'ring-2 ring-primary' : ''}`}
                                onClick={() =>
                                    updateFilters({
                                        department:
                                            selectedDept === 'institutional'
                                                ? 'all'
                                                : 'institutional',
                                    })
                                }
                            >
                                <CardContent className="flex flex-col items-center gap-2 p-3 text-center">
                                    <div className="rounded-xl bg-primary/10 p-2 text-primary transition-transform group-hover:scale-110">
                                        <Building2 className="h-4 w-4" />
                                    </div>
                                    <div className="space-y-0.5">
                                        <p className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                                            Inst.
                                        </p>
                                        <p className="text-lg leading-none font-black">
                                            {institutionalCount}
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Main Table Card */}
                        <Card className="overflow-hidden border-border shadow-sm">
                            <CardHeader className="space-y-4 border-b py-4">
                                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                                    <div>
                                        <CardTitle className="text-md flex items-center gap-2">
                                            <Building className="h-5 w-5 text-primary" />{' '}
                                            Organization Directory
                                        </CardTitle>
                                        <CardDescription>
                                            A complete list of registered
                                            student organizations.
                                        </CardDescription>
                                    </div>
                                    <form
                                        onSubmit={submitSearch}
                                        className="flex items-center gap-2"
                                    >
                                        <div className="relative w-full md:w-64">
                                            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                            <Input
                                                className="h-10 rounded-xl pr-8 pl-9"
                                                placeholder="Search organizations..."
                                                value={search}
                                                onChange={(e) =>
                                                    setSearch(e.target.value)
                                                }
                                            />
                                            {search && (
                                                <button
                                                    type="button"
                                                    onClick={clearSearch}
                                                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                                                    title="Clear search"
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    </form>
                                </div>

                                {/* Status & Department Filter Controls */}
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex w-fit flex-wrap items-center gap-1 rounded-xl bg-muted/40 p-1">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateFilters({
                                                    department: 'all',
                                                })
                                            }
                                            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                                                selectedDept === 'all'
                                                    ? 'bg-background text-foreground shadow'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            All Organizations
                                            <span
                                                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${selectedDept === 'all' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}
                                            >
                                                {stats.total}
                                            </span>
                                        </button>
                                        {departments.map((dept) => (
                                            <button
                                                key={dept.code}
                                                type="button"
                                                onClick={() =>
                                                    updateFilters({
                                                        department:
                                                            selectedDept ===
                                                            dept.code
                                                                ? 'all'
                                                                : dept.code,
                                                    })
                                                }
                                                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                                                    selectedDept === dept.code
                                                        ? 'bg-background text-foreground shadow'
                                                        : 'text-muted-foreground hover:text-foreground'
                                                }`}
                                            >
                                                {dept.code}
                                                <span
                                                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${selectedDept === dept.code ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}
                                                >
                                                    {departmentCounts[
                                                        dept.code
                                                    ] ?? 0}
                                                </span>
                                            </button>
                                        ))}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateFilters({
                                                    department:
                                                        selectedDept ===
                                                        'institutional'
                                                            ? 'all'
                                                            : 'institutional',
                                                })
                                            }
                                            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                                                selectedDept === 'institutional'
                                                    ? 'bg-background text-foreground shadow'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            Institutional
                                            <span
                                                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${selectedDept === 'institutional' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}
                                            >
                                                {institutionalCount}
                                            </span>
                                        </button>
                                    </div>

                                    {/* Status Filter Pills */}
                                    <div className="flex items-center gap-1 rounded-xl bg-muted/40 p-1 text-xs">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateFilters({ status: 'all' })
                                            }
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
                                                    status:
                                                        selectedStatus ===
                                                        'pending'
                                                            ? 'all'
                                                            : 'pending',
                                                })
                                            }
                                            className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
                                                selectedStatus === 'pending'
                                                    ? 'bg-background font-bold text-amber-600 shadow'
                                                    : 'text-muted-foreground hover:text-amber-600'
                                            }`}
                                        >
                                            Pending ({pendingCount})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateFilters({
                                                    status:
                                                        selectedStatus ===
                                                        'approved'
                                                            ? 'all'
                                                            : 'approved',
                                                })
                                            }
                                            className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
                                                selectedStatus === 'approved'
                                                    ? 'bg-background font-bold text-emerald-600 shadow'
                                                    : 'text-muted-foreground hover:text-emerald-600'
                                            }`}
                                        >
                                            Approved ({approvedCount})
                                        </button>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-muted/30">
                                            <TableHead className="font-bold">
                                                Organization
                                            </TableHead>
                                            <TableHead className="font-bold">
                                                Contact Email
                                            </TableHead>
                                            <TableHead className="font-bold">
                                                Affiliation
                                            </TableHead>
                                            <TableHead className="text-center font-bold">
                                                Status
                                            </TableHead>
                                            <TableHead className="text-center font-bold">
                                                Events
                                            </TableHead>
                                            <TableHead className="text-right font-bold">
                                                Actions
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {orgList.map((org) => (
                                            <TableRow
                                                key={org.id}
                                                className="transition-colors hover:bg-muted/50"
                                            >
                                                <TableCell>
                                                    <div
                                                        className="group flex cursor-pointer items-center gap-3"
                                                        onClick={() =>
                                                            setViewingOrg(org)
                                                        }
                                                    >
                                                        <Avatar className="h-9 w-9 rounded-lg border transition-colors group-hover:border-primary/50">
                                                            <AvatarImage
                                                                src={
                                                                    org.logo ??
                                                                    undefined
                                                                }
                                                            />
                                                            <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
                                                                {(
                                                                    org.acronym ||
                                                                    org.name
                                                                ).substring(
                                                                    0,
                                                                    2,
                                                                )}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="flex flex-col">
                                                            <span className="text-sm font-bold transition-colors group-hover:text-primary">
                                                                {org.name}
                                                            </span>
                                                            <span className="text-[10px] tracking-widest text-muted-foreground uppercase">
                                                                {org.acronym ??
                                                                    '—'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-sm text-muted-foreground">
                                                    {org.email}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge
                                                        variant="outline"
                                                        className="text-[10px]"
                                                    >
                                                        {getOrganizationAffiliationLabel(
                                                            org.affiliation_type,
                                                            org.department,
                                                        )}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-center">
                                                    {org.status ===
                                                        'approved' && (
                                                        <Badge className="gap-1 border-emerald-500/30 bg-emerald-500/15 text-[10px] text-emerald-700 dark:text-emerald-400">
                                                            <CheckCircle2 className="h-3 w-3" />{' '}
                                                            Approved
                                                        </Badge>
                                                    )}
                                                    {org.status ===
                                                        'pending' && (
                                                        <Badge className="gap-1 border-amber-500/30 bg-amber-500/15 text-[10px] text-amber-700 dark:text-amber-400">
                                                            <Clock className="h-3 w-3" />{' '}
                                                            Pending
                                                        </Badge>
                                                    )}
                                                    {org.status ===
                                                        'rejected' && (
                                                        <Badge className="gap-1 border-destructive/30 bg-destructive/15 text-[10px] text-destructive">
                                                            <XCircle className="h-3 w-3" />{' '}
                                                            Rejected
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-center text-sm font-medium">
                                                    {org.events_count ?? 0}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        {org.status ===
                                                            'pending' && (
                                                            <>
                                                                <Button
                                                                    size="sm"
                                                                    className="h-8 gap-1 bg-emerald-600 px-2.5 text-xs text-white shadow-sm hover:bg-emerald-700"
                                                                    onClick={() =>
                                                                        handleStatusChange(
                                                                            org,
                                                                            'approved',
                                                                        )
                                                                    }
                                                                >
                                                                    <Check className="h-3.5 w-3.5" />{' '}
                                                                    Approve
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="h-8 gap-1 border-destructive/30 px-2.5 text-xs text-destructive hover:bg-destructive/10"
                                                                    onClick={() =>
                                                                        handleStatusChange(
                                                                            org,
                                                                            'rejected',
                                                                        )
                                                                    }
                                                                >
                                                                    <X className="h-3.5 w-3.5" />{' '}
                                                                    Reject
                                                                </Button>
                                                            </>
                                                        )}

                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger
                                                                asChild
                                                            >
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="h-8 w-8 rounded-lg"
                                                                >
                                                                    <MoreHorizontal className="h-4 w-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent
                                                                align="end"
                                                                className="w-48 rounded-xl"
                                                            >
                                                                <DropdownMenuLabel>
                                                                    Actions
                                                                </DropdownMenuLabel>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    className="cursor-pointer gap-2"
                                                                    onClick={() =>
                                                                        setViewingOrg(
                                                                            org,
                                                                        )
                                                                    }
                                                                >
                                                                    <Eye className="h-4 w-4" />{' '}
                                                                    View Details
                                                                </DropdownMenuItem>
                                                                {org.status !==
                                                                    'approved' && (
                                                                    <DropdownMenuItem
                                                                        className="cursor-pointer gap-2 text-emerald-600"
                                                                        onClick={() =>
                                                                            handleStatusChange(
                                                                                org,
                                                                                'approved',
                                                                            )
                                                                        }
                                                                    >
                                                                        <Check className="h-4 w-4" />{' '}
                                                                        Mark as
                                                                        Approved
                                                                    </DropdownMenuItem>
                                                                )}
                                                                {org.status !==
                                                                    'pending' && (
                                                                    <DropdownMenuItem
                                                                        className="cursor-pointer gap-2 text-amber-600"
                                                                        onClick={() =>
                                                                            handleStatusChange(
                                                                                org,
                                                                                'pending',
                                                                            )
                                                                        }
                                                                    >
                                                                        <Clock className="h-4 w-4" />{' '}
                                                                        Mark as
                                                                        Pending
                                                                    </DropdownMenuItem>
                                                                )}
                                                                {org.status !==
                                                                    'rejected' && (
                                                                    <DropdownMenuItem
                                                                        className="cursor-pointer gap-2 text-destructive"
                                                                        onClick={() =>
                                                                            handleStatusChange(
                                                                                org,
                                                                                'rejected',
                                                                            )
                                                                        }
                                                                    >
                                                                        <XCircle className="h-4 w-4" />{' '}
                                                                        Mark as
                                                                        Rejected
                                                                    </DropdownMenuItem>
                                                                )}
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    className="cursor-pointer gap-2 text-destructive"
                                                                    onClick={() =>
                                                                        remove(
                                                                            org,
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2 className="h-4 w-4" />{' '}
                                                                    Delete
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                        {orgList.length === 0 && (
                                            <TableRow>
                                                <TableCell
                                                    colSpan={6}
                                                    className="py-12 text-center text-muted-foreground"
                                                >
                                                    <div className="flex flex-col items-center justify-center gap-2">
                                                        <p className="font-medium">
                                                            No organizations
                                                            found.
                                                        </p>
                                                        {hasActiveFilters && (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={
                                                                    resetFilters
                                                                }
                                                                className="mt-1"
                                                            >
                                                                Reset all
                                                                filters
                                                            </Button>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                                {organizations.meta.total > 0 && (
                                    <div className="border-t p-4">
                                        {organizations.meta.last_page > 1 ? (
                                            <Pagination
                                                meta={organizations.meta}
                                            />
                                        ) : (
                                            <p className="text-sm text-muted-foreground">
                                                Showing{' '}
                                                {organizations.meta.from ?? 1}{' '}
                                                to{' '}
                                                {organizations.meta.to ??
                                                    organizations.meta
                                                        .total}{' '}
                                                of {organizations.meta.total}{' '}
                                                results
                                            </p>
                                        )}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </>
                )}

                {activeTab === 'requests' && (
                    <div className="space-y-6">
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                            <div>
                                <h3 className="text-lg font-bold">
                                    Profile Update Requests
                                </h3>
                                <p className="text-sm text-muted-foreground">
                                    Review requested changes to official
                                    organization names, acronyms, and
                                    affiliations.
                                </p>
                            </div>
                            {pendingRequestsCount > 0 && (
                                <Badge
                                    variant="outline"
                                    className="self-start border-amber-500/30 bg-amber-500/10 text-xs font-bold text-amber-600 sm:self-auto"
                                >
                                    {pendingRequestsCount} pending review
                                </Badge>
                            )}
                        </div>

                        {pendingRequestsCount === 0 ? (
                            <Card className="border-border">
                                <CardContent className="space-y-3 p-12 text-center">
                                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                                        <CheckCircle2 className="h-8 w-8" />
                                    </div>
                                    <h3 className="text-lg font-bold">
                                        No Pending Update Requests
                                    </h3>
                                    <p className="mx-auto max-w-md text-sm text-muted-foreground">
                                        All campus organization profile changes
                                        have been reviewed. When an organization
                                        submits changes to their name, acronym,
                                        or affiliation, they will appear here.
                                    </p>
                                </CardContent>
                            </Card>
                        ) : (
                            <div className="space-y-4">
                                {pendingRequests.map((req) => (
                                    <Card
                                        key={req.id}
                                        className="overflow-hidden border-border shadow-sm"
                                    >
                                        <CardHeader className="flex flex-col justify-between gap-4 border-b bg-muted/30 px-6 py-4 md:flex-row md:items-center">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-12 w-12 rounded-2xl border border-border">
                                                    <AvatarImage
                                                        src={
                                                            req.organization
                                                                .logo ??
                                                            undefined
                                                        }
                                                    />
                                                    <AvatarFallback className="rounded-2xl bg-primary/10 text-sm font-bold text-primary">
                                                        {(
                                                            req.organization
                                                                .acronym ||
                                                            req.organization
                                                                .name
                                                        ).substring(0, 2)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div>
                                                    <CardTitle className="flex flex-wrap items-center gap-2 text-base font-bold">
                                                        <span>
                                                            {
                                                                req.organization
                                                                    .name
                                                            }
                                                        </span>
                                                        {req.organization
                                                            .acronym && (
                                                            <Badge
                                                                variant="secondary"
                                                                className="text-xs font-semibold"
                                                            >
                                                                {
                                                                    req
                                                                        .organization
                                                                        .acronym
                                                                }
                                                            </Badge>
                                                        )}
                                                    </CardTitle>
                                                    <CardDescription className="text-xs">
                                                        {req.organization.email}{' '}
                                                        • Submitted{' '}
                                                        {req.created_at
                                                            ? new Date(
                                                                  req.created_at,
                                                              ).toLocaleDateString(
                                                                  undefined,
                                                                  {
                                                                      month: 'short',
                                                                      day: 'numeric',
                                                                      year: 'numeric',
                                                                      hour: '2-digit',
                                                                      minute: '2-digit',
                                                                  },
                                                              )
                                                            : 'recently'}
                                                    </CardDescription>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    size="sm"
                                                    className="gap-1.5 rounded-xl bg-emerald-600 text-white shadow-xs hover:bg-emerald-700"
                                                    onClick={() =>
                                                        setConfirmApproveRequest(
                                                            req,
                                                        )
                                                    }
                                                >
                                                    <Check className="h-4 w-4" />{' '}
                                                    Approve Changes
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="gap-1.5 rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10"
                                                    onClick={() => {
                                                        setRejectingRequest(
                                                            req,
                                                        );
                                                        setRejectionNotes('');
                                                    }}
                                                >
                                                    <XCircle className="h-4 w-4" />{' '}
                                                    Reject
                                                </Button>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="p-6">
                                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                                {/* Organization Name Comparison */}
                                                <div className="space-y-2 rounded-xl border border-border/50 bg-muted/40 p-4">
                                                    <span className="block text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                                        Organization Name
                                                    </span>
                                                    <div className="space-y-1.5 text-sm">
                                                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                            <span>
                                                                Current:
                                                            </span>
                                                            <span className="line-through">
                                                                {req.old_name}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 font-semibold text-foreground">
                                                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                                            <span
                                                                className={
                                                                    req.old_name !==
                                                                    req.requested_name
                                                                        ? 'font-bold text-emerald-600 dark:text-emerald-400'
                                                                        : ''
                                                                }
                                                            >
                                                                {
                                                                    req.requested_name
                                                                }
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Acronym Comparison */}
                                                <div className="space-y-2 rounded-xl border border-border/50 bg-muted/40 p-4">
                                                    <span className="block text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                                        Acronym
                                                    </span>
                                                    <div className="space-y-1.5 text-sm">
                                                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                            <span>
                                                                Current:
                                                            </span>
                                                            <span className="line-through">
                                                                {req.old_acronym ||
                                                                    'None'}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 font-semibold text-foreground">
                                                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                                            <span
                                                                className={
                                                                    req.old_acronym !==
                                                                    req.requested_acronym
                                                                        ? 'font-bold text-emerald-600 dark:text-emerald-400'
                                                                        : ''
                                                                }
                                                            >
                                                                {req.requested_acronym ||
                                                                    'None'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Affiliation / Department Comparison */}
                                                <div className="space-y-2 rounded-xl border border-border/50 bg-muted/40 p-4">
                                                    <span className="block text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                                        Affiliation & Campus
                                                    </span>
                                                    <div className="space-y-1.5 text-sm">
                                                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                            <span>
                                                                Current:
                                                            </span>
                                                            <span className="line-through">
                                                                {
                                                                    req.old_affiliation_label
                                                                }
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 font-semibold text-foreground">
                                                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                                            <span
                                                                className={
                                                                    req.old_affiliation_label !==
                                                                    req.requested_affiliation_label
                                                                        ? 'font-bold text-emerald-600 dark:text-emerald-400'
                                                                        : ''
                                                                }
                                                            >
                                                                {
                                                                    req.requested_affiliation_label
                                                                }
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Modal: Confirm Approve Update Request */}
            <Dialog
                open={Boolean(confirmApproveRequest)}
                onOpenChange={(open) => !open && setConfirmApproveRequest(null)}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                            <CheckCircle2 className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">
                            Approve Detail Changes?
                        </DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            This will immediately apply the requested changes to{' '}
                            <span className="font-semibold text-foreground">
                                {confirmApproveRequest?.organization.name}
                            </span>{' '}
                            and notify the organization via email.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2 sm:justify-center">
                        <Button
                            variant="outline"
                            onClick={() => setConfirmApproveRequest(null)}
                            disabled={isProcessingRequest}
                            className="rounded-xl"
                        >
                            Cancel
                        </Button>
                        <Button
                            className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
                            onClick={handleApproveRequest}
                            disabled={isProcessingRequest}
                        >
                            {isProcessingRequest
                                ? 'Approving...'
                                : 'Yes, Approve Changes'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal: Confirm Reject Update Request */}
            <Dialog
                open={Boolean(rejectingRequest)}
                onOpenChange={(open) => !open && setRejectingRequest(null)}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                            <XCircle className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">
                            Decline Update Request
                        </DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Decline the profile changes requested by{' '}
                            <span className="font-semibold text-foreground">
                                {rejectingRequest?.organization.name}
                            </span>
                            . The organization will be notified with your
                            feedback.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2 py-2">
                        <Label
                            htmlFor="reject_reason"
                            className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                        >
                            Reason / Feedback (Optional)
                        </Label>
                        <Textarea
                            id="reject_reason"
                            className="min-h-[90px] resize-none text-sm"
                            placeholder="Explain why the update was not approved (e.g. Official documents required)..."
                            value={rejectionNotes}
                            onChange={(e) => setRejectionNotes(e.target.value)}
                        />
                    </div>
                    <DialogFooter className="mt-2 gap-2 sm:justify-end">
                        <Button
                            variant="outline"
                            onClick={() => setRejectingRequest(null)}
                            disabled={isProcessingRequest}
                            className="rounded-xl"
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleRejectRequest}
                            disabled={isProcessingRequest}
                            className="rounded-xl"
                        >
                            {isProcessingRequest
                                ? 'Rejecting...'
                                : 'Decline Request'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
