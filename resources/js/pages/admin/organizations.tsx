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
    ArrowUpDown,
    ArrowUp,
    ArrowDown,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Download,
    RotateCcw,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { destroy as destroyOrg } from '@/actions/App/Http/Controllers/Admin/OrganizationController';
import {
    approve as approveUpdateRequest,
    reject as rejectUpdateRequest,
} from '@/actions/App/Http/Controllers/Admin/OrganizationUpdateRequestController';
import { DataTableShell } from '@/components/layout/data-table-shell';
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
import { Textarea } from '@/components/ui/textarea';
import { getDepartmentColors } from '@/config/department-colors';
import { useDepartmentCatalog } from '@/hooks/use-academic-catalog';
import AppLayout from '@/layouts/app-layout';
import { activateFilterCard, scrollToResults } from '@/lib/scroll-to-results';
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
        per_page?: number;
        sort_by?: string;
        sort_direction?: 'asc' | 'desc';
    };
}

function OrganizationProfileModal({
    org,
    onClose,
    onStatusChange,
    onToggleSuspension,
}: {
    org: OrganizationResource;
    onClose: () => void;
    onStatusChange: (
        org: OrganizationResource,
        status: 'approved' | 'rejected' | 'pending',
    ) => void;
    onToggleSuspension?: (org: OrganizationResource) => void;
}) {
    const { getOrganizationAffiliationLabel } = useDepartmentCatalog();
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex shrink-0 items-start justify-between gap-4 border-b p-6">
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
                                {Boolean(
                                    org.is_suspended || org.suspended_at,
                                ) && (
                                    <Badge className="gap-1 border-amber-500/30 bg-amber-500/15 text-[10px] text-amber-700 dark:text-amber-400">
                                        <ShieldAlert className="h-3 w-3" />{' '}
                                        Suspended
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
                <div className="flex-1 space-y-4 overflow-y-auto p-6 text-sm">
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

                    {/* List of Officers */}
                    <div className="space-y-2 pt-2">
                        <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                <Users className="h-3.5 w-3.5" />
                                List of Officers
                            </span>
                            {org.officers && org.officers.length > 0 && (
                                <Badge
                                    variant="secondary"
                                    className="text-[11px] font-semibold"
                                >
                                    {org.officers.length}{' '}
                                    {org.officers.length === 1
                                        ? 'Officer'
                                        : 'Officers'}
                                </Badge>
                            )}
                        </div>

                        {org.officers && org.officers.length > 0 ? (
                            <div className="space-y-2">
                                {org.officers.map((officer) => (
                                    <div
                                        key={officer.id}
                                        className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-muted/30 p-3 transition-colors hover:bg-muted/50"
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <Avatar className="h-10 w-10 shrink-0 rounded-lg border border-border/60">
                                                <AvatarImage
                                                    src={
                                                        officer.student
                                                            .avatar ?? undefined
                                                    }
                                                />
                                                <AvatarFallback className="rounded-lg bg-primary/10 text-xs font-bold text-primary">
                                                    {officer.student.name.substring(
                                                        0,
                                                        1,
                                                    )}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm leading-tight font-bold">
                                                    {officer.student.name}
                                                </p>
                                                <p className="mt-0.5 truncate text-xs font-medium text-primary">
                                                    {officer.position}
                                                </p>
                                                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                                    <span className="truncate">
                                                        {officer.student.email}
                                                    </span>
                                                    {officer.student
                                                        .student_number && (
                                                        <>
                                                            <span>•</span>
                                                            <span className="shrink-0">
                                                                {
                                                                    officer
                                                                        .student
                                                                        .student_number
                                                                }
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        {officer.duties &&
                                            officer.duties.length > 0 && (
                                                <Badge
                                                    variant="outline"
                                                    className="hidden shrink-0 text-[10px] text-muted-foreground sm:inline-flex"
                                                >
                                                    {officer.duties.length}{' '}
                                                    {officer.duties.length === 1
                                                        ? 'duty'
                                                        : 'duties'}
                                                </Badge>
                                            )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-xl border border-dashed border-border/60 bg-muted/20 p-4 text-center">
                                <Users className="mx-auto mb-1.5 h-6 w-6 text-muted-foreground/40" />
                                <p className="text-xs font-medium text-muted-foreground">
                                    No officers listed for this organization.
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Actions Footer */}
                <div className="flex shrink-0 items-center justify-between gap-3 border-t bg-muted/20 p-4">
                    <div className="flex items-center gap-2">
                        {org.status === 'pending' && (
                            <>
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
                            </>
                        )}
                        {org.status === 'approved' && onToggleSuspension && (
                            <Button
                                size="sm"
                                variant="outline"
                                className={`gap-1.5 ${
                                    org.is_suspended || org.suspended_at
                                        ? 'border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10'
                                        : 'border-amber-500/30 text-amber-600 hover:bg-amber-500/10'
                                }`}
                                onClick={() => {
                                    onToggleSuspension(org);
                                    onClose();
                                }}
                            >
                                {org.is_suspended || org.suspended_at ? (
                                    <>
                                        <CheckCircle2 className="h-4 w-4" />{' '}
                                        Reactivate Account
                                    </>
                                ) : (
                                    <>
                                        <ShieldAlert className="h-4 w-4" />{' '}
                                        Suspend Account
                                    </>
                                )}
                            </Button>
                        )}
                        {org.status === 'rejected' && (
                            <Button
                                size="sm"
                                className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                                onClick={() => {
                                    onStatusChange(org, 'approved');
                                    onClose();
                                }}
                            >
                                <Check className="h-4 w-4" /> Re-approve
                                Organization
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
    const { getAllDepartments, getOrganizationAffiliationLabel } =
        useDepartmentCatalog();
    const organizationsRef = useRef<HTMLDivElement>(null);
    const requestsRef = useRef<HTMLDivElement>(null);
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
    const pageSize = filters.per_page || 10;
    const sortColumn =
        (filters.sort_by as
            | 'name'
            | 'email'
            | 'department'
            | 'status'
            | 'events_count') || 'name';
    const sortDirection = filters.sort_direction || 'asc';
    const [viewingOrg, setViewingOrg] = useState<OrganizationResource | null>(
        null,
    );

    useEffect(() => {
        setSearch(filters.search || '');
    }, [filters.search]);

    const updateFilters = (
        newParams: {
            search?: string;
            department?: string;
            status?: string;
            per_page?: number;
            sort_by?: string;
            sort_direction?: 'asc' | 'desc';
            page?: number;
        },
        scrollAfterFilter = false,
    ) => {
        const query: Record<string, string | number> = {};

        const nextSearch =
            newParams.search !== undefined ? newParams.search : search;
        const nextDept =
            newParams.department !== undefined
                ? newParams.department
                : selectedDept;
        const nextStatus =
            newParams.status !== undefined ? newParams.status : selectedStatus;
        const nextPerPage =
            newParams.per_page !== undefined ? newParams.per_page : pageSize;
        const nextSortBy =
            newParams.sort_by !== undefined ? newParams.sort_by : sortColumn;
        const nextSortDir =
            newParams.sort_direction !== undefined
                ? newParams.sort_direction
                : sortDirection;

        if (nextSearch.trim()) {
            query.search = nextSearch.trim();
        }
        if (nextDept && nextDept !== 'all') {
            query.department = nextDept;
        }
        if (nextStatus && nextStatus !== 'all') {
            query.status = nextStatus;
        }
        if (nextPerPage && nextPerPage !== 10) {
            query.per_page = nextPerPage;
        }
        if (nextSortBy && (nextSortBy !== 'name' || nextSortDir !== 'asc')) {
            query.sort_by = nextSortBy;
            query.sort_direction = nextSortDir;
        }
        if (newParams.page && newParams.page > 1) {
            query.page = newParams.page;
        }

        router.get('/admin/organizations', query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onSuccess: () => {
                if (scrollAfterFilter)
                    scrollToResults(() => organizationsRef.current);
            },
        });
    };

    const handleSort = (
        column: 'name' | 'email' | 'department' | 'status' | 'events_count',
    ) => {
        const nextDir =
            sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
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
            department: 'all',
            status: 'all',
            per_page: 10,
            sort_by: 'name',
            sort_direction: 'asc',
            page: 1,
        });
    };

    const hasActiveFilters =
        selectedDept !== 'all' ||
        selectedStatus !== 'all' ||
        Boolean(search.trim()) ||
        pageSize !== 10;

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

    const handleToggleSuspension = (org: OrganizationResource) => {
        const isCurrentlySuspended = Boolean(
            org.is_suspended || org.suspended_at,
        );
        const actionText = isCurrentlySuspended ? 'reactivate' : 'suspend';
        if (
            !confirm(
                `Are you sure you want to ${actionText} ${org.name}'s account?`,
            )
        ) {
            return;
        }

        router.patch(
            `/admin/organizations/${org.id}/toggle-suspension`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success(
                        isCurrentlySuspended
                            ? `${org.name} account reactivated.`
                            : `${org.name} account suspended.`,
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

    const sortedOrgList = useMemo(() => {
        const list = [...orgList];
        return list.sort((a, b) => {
            let valA: string | number = '';
            let valB: string | number = '';

            if (sortColumn === 'name') {
                valA = a.name?.toLowerCase() ?? '';
                valB = b.name?.toLowerCase() ?? '';
            } else if (sortColumn === 'email') {
                valA = a.email?.toLowerCase() ?? '';
                valB = b.email?.toLowerCase() ?? '';
            } else if (sortColumn === 'department') {
                valA = (a.department || a.affiliation_type || '').toLowerCase();
                valB = (b.department || b.affiliation_type || '').toLowerCase();
            } else if (sortColumn === 'status') {
                valA = a.status?.toLowerCase() ?? '';
                valB = b.status?.toLowerCase() ?? '';
            } else if (sortColumn === 'events_count') {
                valA = a.events_count ?? 0;
                valB = b.events_count ?? 0;
            }

            if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
            if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
            return 0;
        });
    }, [orgList, sortColumn, sortDirection]);

    const exportToCsv = () => {
        if (!sortedOrgList.length) return;

        const headers = [
            'Organization Name',
            'Acronym',
            'Contact Email',
            'Affiliation',
            'Status',
            'Total Events',
        ];
        const rows = sortedOrgList.map((org) => [
            org.name ?? '',
            org.acronym ?? '',
            org.email ?? '',
            getOrganizationAffiliationLabel(
                org.affiliation_type,
                org.department,
            ),
            org.status ?? '',
            org.events_count ?? 0,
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
        link.download = `cspc-organizations-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
        toast.success('Organizations exported to CSV');
    };

    const paginationPages = useMemo(() => {
        const meta = organizations.meta;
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
            return [
                1,
                '...',
                total - 4,
                total - 3,
                total - 2,
                total - 1,
                total,
            ];
        }
        return [1, '...', current - 1, current, current + 1, '...', total];
    }, [organizations.meta]);

    const departments = getAllDepartments(true);
    const pendingCount = stats.pending ?? 0;
    const approvedCount = stats.approved ?? 0;

    return (
        <AppLayout
            breadcrumbs={breadcrumbs}
            adminRealtimeBlocked={Boolean(
                viewingOrg ||
                    confirmApproveRequest ||
                    rejectingRequest ||
                    isProcessingRequest,
            )}
        >
            <Head title="Organizations Management" />

            {viewingOrg && (
                <OrganizationProfileModal
                    org={viewingOrg}
                    onClose={() => setViewingOrg(null)}
                    onStatusChange={handleStatusChange}
                    onToggleSuspension={handleToggleSuspension}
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
                        role="button"
                        tabIndex={0}
                        onKeyDown={activateFilterCard}
                        className={`cursor-pointer border-border shadow-sm transition-all hover:shadow-md ${selectedStatus === 'all' && activeTab === 'organizations' ? 'ring-2 ring-primary' : ''}`}
                        onClick={() => {
                            setActiveTab('organizations');
                            updateFilters({ status: 'all', page: 1 }, true);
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
                        role="button"
                        tabIndex={0}
                        onKeyDown={activateFilterCard}
                        className={`cursor-pointer border-border shadow-sm transition-all hover:shadow-md ${selectedStatus === 'pending' && activeTab === 'organizations' ? 'ring-2 ring-amber-500' : ''} ${pendingCount > 0 ? 'border-amber-500/40 bg-amber-500/5' : ''}`}
                        onClick={() => {
                            setActiveTab('organizations');
                            updateFilters(
                                {
                                    status:
                                        selectedStatus === 'pending'
                                            ? 'all'
                                            : 'pending',

                                    page: 1,
                                },
                                true,
                            );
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
                        role="button"
                        tabIndex={0}
                        onKeyDown={activateFilterCard}
                        className={`cursor-pointer border-border shadow-sm transition-all hover:shadow-md ${selectedStatus === 'approved' && activeTab === 'organizations' ? 'ring-2 ring-emerald-500' : ''}`}
                        onClick={() => {
                            setActiveTab('organizations');
                            updateFilters(
                                {
                                    status:
                                        selectedStatus === 'approved'
                                            ? 'all'
                                            : 'approved',

                                    page: 1,
                                },
                                true,
                            );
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
                        role="button"
                        tabIndex={0}
                        onKeyDown={activateFilterCard}
                        className={`cursor-pointer border-border shadow-sm transition-all hover:shadow-md ${activeTab === 'requests' ? 'ring-2 ring-primary' : ''} ${pendingRequestsCount > 0 ? 'border-amber-500/40 bg-amber-500/5' : ''}`}
                        onClick={() => {
                            setActiveTab('requests');
                            scrollToResults(() => requestsRef.current);
                        }}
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

                        {/* Main Table Card (DataTable) */}
                        <Card
                            ref={organizationsRef}
                            className="scroll-mt-4 overflow-hidden border-border shadow-sm"
                        >
                            <CardHeader className="space-y-4 border-b py-4">
                                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                                    <div>
                                        <CardTitle className="text-md flex items-center gap-2">
                                            <Building className="h-5 w-5 text-primary" />{' '}
                                            Organization Directory
                                        </CardTitle>
                                        <CardDescription>
                                            A complete, searchable directory of
                                            registered student organizations.
                                        </CardDescription>
                                    </div>
                                    {hasActiveFilters && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={resetFilters}
                                            className="h-8 gap-1.5 rounded-lg text-xs"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                            <span>Reset Filters</span>
                                        </Button>
                                    )}
                                </div>

                                {/* Status & Department Filter Controls */}
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex w-fit flex-wrap items-center gap-1 rounded-xl bg-muted/40 p-1">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateFilters({
                                                    department: 'all',
                                                    page: 1,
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
                                                        page: 1,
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
                                                    page: 1,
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
                                                updateFilters({
                                                    status: 'all',
                                                    page: 1,
                                                })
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
                                                    page: 1,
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
                                                    page: 1,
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

                                {/* DataTables Controls Toolbar */}
                                <div className="flex flex-col justify-between gap-3 border-t pt-3 sm:flex-row sm:items-center">
                                    {/* Left: Page size selector & CSV export */}
                                    <div className="flex flex-wrap items-center gap-3">
                                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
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
                                                sortedOrgList.length === 0
                                            }
                                            className="h-8 gap-1.5 rounded-lg text-xs font-semibold"
                                            title="Export organizations to CSV"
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
                                        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                        <Input
                                            className="h-8 rounded-lg pr-8 pl-9 text-xs"
                                            placeholder="Search by name, acronym, or email..."
                                            value={search}
                                            onChange={(e) =>
                                                setSearch(e.target.value)
                                            }
                                        />
                                        {search && (
                                            <button
                                                type="button"
                                                onClick={clearSearch}
                                                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                                title="Clear search"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </form>
                                </div>
                            </CardHeader>

                            {/* Table Content */}
                            <CardContent className="p-0">
                                <DataTableShell>
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="bg-muted/30">
                                                {/* Sortable: Organization */}
                                                <TableHead
                                                    className="cursor-pointer font-bold transition-colors select-none hover:bg-muted/60"
                                                    onClick={() =>
                                                        handleSort('name')
                                                    }
                                                    title="Click to sort by Organization"
                                                >
                                                    <div className="flex items-center gap-1.5">
                                                        <span>
                                                            Organization
                                                        </span>
                                                        {sortColumn ===
                                                        'name' ? (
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

                                                {/* Sortable: Contact Email */}
                                                <TableHead
                                                    className="cursor-pointer font-bold transition-colors select-none hover:bg-muted/60"
                                                    onClick={() =>
                                                        handleSort('email')
                                                    }
                                                    title="Click to sort by Contact Email"
                                                >
                                                    <div className="flex items-center gap-1.5">
                                                        <span>
                                                            Contact Email
                                                        </span>
                                                        {sortColumn ===
                                                        'email' ? (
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

                                                {/* Sortable: Affiliation */}
                                                <TableHead
                                                    className="cursor-pointer font-bold transition-colors select-none hover:bg-muted/60"
                                                    onClick={() =>
                                                        handleSort('department')
                                                    }
                                                    title="Click to sort by Affiliation"
                                                >
                                                    <div className="flex items-center gap-1.5">
                                                        <span>Affiliation</span>
                                                        {sortColumn ===
                                                        'department' ? (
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

                                                {/* Sortable: Status */}
                                                <TableHead
                                                    className="cursor-pointer text-center font-bold transition-colors select-none hover:bg-muted/60"
                                                    onClick={() =>
                                                        handleSort('status')
                                                    }
                                                    title="Click to sort by Status"
                                                >
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <span>Status</span>
                                                        {sortColumn ===
                                                        'status' ? (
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

                                                {/* Sortable: Events */}
                                                <TableHead
                                                    className="cursor-pointer text-center font-bold transition-colors select-none hover:bg-muted/60"
                                                    onClick={() =>
                                                        handleSort(
                                                            'events_count',
                                                        )
                                                    }
                                                    title="Click to sort by Events count"
                                                >
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <span>Events</span>
                                                        {sortColumn ===
                                                        'events_count' ? (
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

                                                <TableHead className="text-right font-bold">
                                                    Actions
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {sortedOrgList.map((org) => (
                                                <TableRow
                                                    key={org.id}
                                                    className="transition-colors hover:bg-muted/50"
                                                >
                                                    <TableCell>
                                                        <div
                                                            className="group flex cursor-pointer items-center gap-3"
                                                            onClick={() =>
                                                                setViewingOrg(
                                                                    org,
                                                                )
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
                                                        <div className="flex flex-col items-center justify-center gap-1">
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
                                                            {Boolean(
                                                                org.is_suspended ||
                                                                org.suspended_at,
                                                            ) && (
                                                                <Badge className="gap-1 border-amber-500/30 bg-amber-500/15 text-[10px] text-amber-700 dark:text-amber-400">
                                                                    <ShieldAlert className="h-3 w-3" />{' '}
                                                                    Suspended
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-center text-sm font-medium">
                                                        <span className="font-semibold text-foreground">
                                                            {org.events_count ??
                                                                0}
                                                        </span>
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
                                                                        View
                                                                        Details
                                                                    </DropdownMenuItem>

                                                                    {/* Pending status actions */}
                                                                    {org.status ===
                                                                        'pending' && (
                                                                        <>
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
                                                                                Approve
                                                                                Organization
                                                                            </DropdownMenuItem>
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
                                                                                Reject
                                                                                Application
                                                                            </DropdownMenuItem>
                                                                        </>
                                                                    )}

                                                                    {/* Approved status actions: Suspend / Reactivate */}
                                                                    {org.status ===
                                                                        'approved' && (
                                                                        <DropdownMenuItem
                                                                            className={`cursor-pointer gap-2 ${
                                                                                org.is_suspended ||
                                                                                org.suspended_at
                                                                                    ? 'text-emerald-600'
                                                                                    : 'text-amber-600'
                                                                            }`}
                                                                            onClick={() =>
                                                                                handleToggleSuspension(
                                                                                    org,
                                                                                )
                                                                            }
                                                                        >
                                                                            {org.is_suspended ||
                                                                            org.suspended_at ? (
                                                                                <>
                                                                                    <CheckCircle2 className="h-4 w-4" />{' '}
                                                                                    Reactivate
                                                                                    Account
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <ShieldAlert className="h-4 w-4" />{' '}
                                                                                    Suspend
                                                                                    Account
                                                                                </>
                                                                            )}
                                                                        </DropdownMenuItem>
                                                                    )}

                                                                    {/* Rejected status actions: Re-approve */}
                                                                    {org.status ===
                                                                        'rejected' && (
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
                                                                            Re-approve
                                                                            Organization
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

                                            {/* Empty State */}
                                            {sortedOrgList.length === 0 && (
                                                <TableRow>
                                                    <TableCell
                                                        colSpan={6}
                                                        className="py-12 text-center"
                                                    >
                                                        <div className="flex flex-col items-center justify-center space-y-3">
                                                            <div className="rounded-full bg-muted p-3 text-muted-foreground">
                                                                <Search className="h-6 w-6" />
                                                            </div>
                                                            <div className="space-y-1">
                                                                <p className="text-sm font-semibold">
                                                                    No matching
                                                                    organizations
                                                                    found
                                                                </p>
                                                                <p className="max-w-sm text-xs text-muted-foreground">
                                                                    {hasActiveFilters
                                                                        ? 'No organizations match your current search and filter criteria.'
                                                                        : 'No student organizations are currently registered on the platform.'}
                                                                </p>
                                                            </div>
                                                            {hasActiveFilters && (
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={
                                                                        resetFilters
                                                                    }
                                                                    className="mt-2 gap-1.5 rounded-lg text-xs"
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
                                        {organizations.meta.total === 0 ? (
                                            <span>
                                                Showing 0 to 0 of 0 entries
                                            </span>
                                        ) : (
                                            <span>
                                                Showing{' '}
                                                <strong className="font-semibold text-foreground">
                                                    {organizations.meta.from ??
                                                        1}
                                                </strong>{' '}
                                                to{' '}
                                                <strong className="font-semibold text-foreground">
                                                    {organizations.meta.to ??
                                                        organizations.meta
                                                            .total}
                                                </strong>{' '}
                                                of{' '}
                                                <strong className="font-semibold text-foreground">
                                                    {organizations.meta.total}
                                                </strong>{' '}
                                                entries
                                                {organizations.meta.total !==
                                                    stats.total && (
                                                    <span className="ml-1 opacity-80">
                                                        (filtered from{' '}
                                                        {stats.total} total)
                                                    </span>
                                                )}
                                            </span>
                                        )}
                                    </div>

                                    {/* Pagination Controls */}
                                    {organizations.meta.last_page > 1 && (
                                        <div className="flex items-center gap-1 select-none">
                                            {/* First Page */}
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                className="h-8 w-8 rounded-lg"
                                                onClick={() =>
                                                    updateFilters({ page: 1 })
                                                }
                                                disabled={
                                                    organizations.meta
                                                        .current_page === 1
                                                }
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
                                                    updateFilters({
                                                        page:
                                                            organizations.meta
                                                                .current_page -
                                                            1,
                                                    })
                                                }
                                                disabled={
                                                    organizations.meta
                                                        .current_page === 1
                                                }
                                                title="Previous page"
                                            >
                                                <ChevronLeft className="h-3.5 w-3.5" />
                                            </Button>

                                            {/* Numbered Page Buttons */}
                                            {paginationPages.map((p, idx) =>
                                                p === '...' ? (
                                                    <span
                                                        key={`dots-${idx}`}
                                                        className="px-1.5 font-semibold text-muted-foreground"
                                                    >
                                                        ...
                                                    </span>
                                                ) : (
                                                    <Button
                                                        key={`page-${p}`}
                                                        variant={
                                                            organizations.meta
                                                                .current_page ===
                                                            p
                                                                ? 'default'
                                                                : 'outline'
                                                        }
                                                        size="icon"
                                                        className={`h-8 w-8 rounded-lg text-xs font-semibold ${
                                                            organizations.meta
                                                                .current_page ===
                                                            p
                                                                ? 'pointer-events-none shadow-xs'
                                                                : 'hover:bg-muted'
                                                        }`}
                                                        onClick={() =>
                                                            updateFilters({
                                                                page: Number(p),
                                                            })
                                                        }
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
                                                onClick={() =>
                                                    updateFilters({
                                                        page:
                                                            organizations.meta
                                                                .current_page +
                                                            1,
                                                    })
                                                }
                                                disabled={
                                                    organizations.meta
                                                        .current_page ===
                                                    organizations.meta.last_page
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
                                                    updateFilters({
                                                        page: organizations.meta
                                                            .last_page,
                                                    })
                                                }
                                                disabled={
                                                    organizations.meta
                                                        .current_page ===
                                                    organizations.meta.last_page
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
                    </>
                )}

                {activeTab === 'requests' && (
                    <div ref={requestsRef} className="space-y-6">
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
