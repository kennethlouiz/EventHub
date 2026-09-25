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
import { useState } from 'react';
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
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { getAllDepartments, getDepartmentColors, getOrganizationAffiliationLabel } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, OrganizationPendingUpdateRequest, OrganizationResource, PaginatedResponse } from '@/types';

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
    };
    pendingUpdateRequests?: OrganizationPendingUpdateRequest[];
    departmentCounts: Record<string, number>;
    institutionalCount?: number;
    filters: { search: string };
}

function OrganizationProfileModal({
    org,
    onClose,
    onStatusChange,
}: {
    org: OrganizationResource;
    onClose: () => void;
    onStatusChange: (org: OrganizationResource, status: 'approved' | 'rejected' | 'pending') => void;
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
                            <div className="flex items-center gap-2 flex-wrap">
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
                            <div className="flex items-center gap-2 pt-0.5">
                                <Badge variant="outline" className="text-[10px]">
                                    {getOrganizationAffiliationLabel(org.affiliation_type, org.department)}
                                </Badge>
                                {org.status === 'approved' && (
                                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] gap-1">
                                        <CheckCircle2 className="h-3 w-3" /> Approved
                                    </Badge>
                                )}
                                {org.status === 'pending' && (
                                    <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[10px] gap-1">
                                        <Clock className="h-3 w-3" /> Pending Review
                                    </Badge>
                                )}
                                {org.status === 'rejected' && (
                                    <Badge className="bg-destructive/15 text-destructive border-destructive/30 text-[10px] gap-1">
                                        <XCircle className="h-3 w-3" /> Rejected
                                    </Badge>
                                )}
                            </div>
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
                                Affiliation
                            </span>
                            <span className="text-sm font-bold">
                                {getOrganizationAffiliationLabel(org.affiliation_type, org.department)}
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
                        {org.office_location && (
                            <div className="flex justify-between items-center py-1 border-b border-border/40">
                                <span className="text-muted-foreground">Office Location</span>
                                <span className="font-semibold text-right max-w-[60%] truncate">{org.office_location}</span>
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

                {/* Actions Footer */}
                <div className="p-4 border-t bg-muted/20 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        {org.status !== 'approved' && (
                            <Button
                                size="sm"
                                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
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
                                className="text-destructive hover:bg-destructive/10 border-destructive/30 gap-1.5"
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
    const [activeTab, setActiveTab] = useState<'organizations' | 'requests'>('organizations');
    const [confirmApproveRequest, setConfirmApproveRequest] = useState<OrganizationPendingUpdateRequest | null>(null);
    const [rejectingRequest, setRejectingRequest] = useState<OrganizationPendingUpdateRequest | null>(null);
    const [rejectionNotes, setRejectionNotes] = useState('');
    const [isProcessingRequest, setIsProcessingRequest] = useState(false);

    const pendingRequests = pendingUpdateRequests ?? [];
    const pendingRequestsCount = pendingRequests.length;

    const handleApproveRequest = () => {
        if (!confirmApproveRequest) return;
        setIsProcessingRequest(true);
        router.patch(approveUpdateRequest.url({ updateRequest: confirmApproveRequest.id }), {}, {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmApproveRequest(null);
                toast.success('Organization update request approved and details updated.');
            },
            onFinish: () => setIsProcessingRequest(false),
        });
    };

    const handleRejectRequest = () => {
        if (!rejectingRequest) return;
        setIsProcessingRequest(true);
        router.patch(rejectUpdateRequest.url({ updateRequest: rejectingRequest.id }), {
            admin_notes: rejectionNotes,
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setRejectingRequest(null);
                setRejectionNotes('');
                toast.success('Organization update request rejected.');
            },
            onFinish: () => setIsProcessingRequest(false),
        });
    };

    const [search, setSearch] = useState(filters.search || '');
    const [selectedDept, setSelectedDept] = useState<string>('all');
    const [selectedStatus, setSelectedStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
    const [viewingOrg, setViewingOrg] = useState<OrganizationResource | null>(null);

    const submitSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/admin/organizations', { search }, { preserveState: true });
    };

    const handleStatusChange = (org: OrganizationResource, status: 'approved' | 'rejected' | 'pending') => {
        router.patch(`/admin/organizations/${org.id}`, { status }, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(`Organization ${status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'status updated'}.`);
            },
        });
    };

    const remove = (org: OrganizationResource) => {
        if (!confirm(`Are you sure you want to remove ${org.name}? This cannot be undone.`)) {
            return;
        }

        router.delete(destroyOrg({ organization: org.id }).url, {
            onSuccess: () => toast.success('Organization removed successfully'),
        });
    };

    const filteredOrganizations = organizations.data.filter((org) => {
        if (selectedDept === 'institutional') {
            if (org.affiliation_type !== 'institutional') return false;
        } else if (selectedDept !== 'all' && org.department !== selectedDept) {
            return false;
        }
        if (selectedStatus !== 'all' && org.status !== selectedStatus) return false;
        if (search.trim()) {
            const q = search.toLowerCase();
            const affiliation = getOrganizationAffiliationLabel(
                org.affiliation_type,
                org.department,
            ).toLowerCase();
            return (
                org.name.toLowerCase().includes(q) ||
                (org.acronym && org.acronym.toLowerCase().includes(q)) ||
                (org.email && org.email.toLowerCase().includes(q)) ||
                affiliation.includes(q) ||
                (org.department && org.department.toLowerCase().includes(q))
            );
        }
        return true;
    });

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

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Organizations Management</h2>
                        <p className="text-muted-foreground">Review, approve, and manage registered campus organizations.</p>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card
                        className={`border-border shadow-sm cursor-pointer transition-all hover:shadow-md ${selectedStatus === 'all' && activeTab === 'organizations' ? 'ring-2 ring-primary' : ''}`}
                        onClick={() => {
                            setActiveTab('organizations');
                            setSelectedStatus('all');
                        }}
                    >
                        <CardContent className="p-5 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300">
                                <Building2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Organizations</p>
                                <p className="text-2xl font-black">{stats.total}</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        className={`border-border shadow-sm cursor-pointer transition-all hover:shadow-md ${selectedStatus === 'pending' && activeTab === 'organizations' ? 'ring-2 ring-amber-500' : ''} ${pendingCount > 0 ? 'border-amber-500/40 bg-amber-500/5' : ''}`}
                        onClick={() => {
                            setActiveTab('organizations');
                            setSelectedStatus(selectedStatus === 'pending' ? 'all' : 'pending');
                        }}
                    >
                        <CardContent className="p-5 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-400">
                                <Clock className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Pending Registrations</p>
                                <div className="flex items-center gap-2">
                                    <p className="text-2xl font-black text-amber-600 dark:text-amber-400">{pendingCount}</p>
                                    {pendingCount > 0 && (
                                        <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-600 bg-amber-500/10 font-bold">
                                            Needs Review
                                        </Badge>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        className={`border-border shadow-sm cursor-pointer transition-all hover:shadow-md ${selectedStatus === 'approved' && activeTab === 'organizations' ? 'ring-2 ring-emerald-500' : ''}`}
                        onClick={() => {
                            setActiveTab('organizations');
                            setSelectedStatus(selectedStatus === 'approved' ? 'all' : 'approved');
                        }}
                    >
                        <CardContent className="p-5 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Approved</p>
                                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{approvedCount}</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card
                        className={`border-border shadow-sm cursor-pointer transition-all hover:shadow-md ${activeTab === 'requests' ? 'ring-2 ring-primary' : ''} ${pendingRequestsCount > 0 ? 'border-amber-500/40 bg-amber-500/5' : ''}`}
                        onClick={() => setActiveTab('requests')}
                    >
                        <CardContent className="p-5 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-purple-500/15 text-purple-700 dark:text-purple-400">
                                <FileEdit className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Update Requests</p>
                                <div className="flex items-center gap-2">
                                    <p className="text-2xl font-black text-purple-600 dark:text-purple-400">{pendingRequestsCount}</p>
                                    {pendingRequestsCount > 0 && (
                                        <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-600 bg-amber-500/10 font-bold">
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
                        className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                            activeTab === 'organizations'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                        }`}
                    >
                        <Building2 className="h-4 w-4" />
                        All Organizations
                        <Badge variant={activeTab === 'organizations' ? 'secondary' : 'outline'} className="ml-1 text-xs">
                            {stats.total}
                        </Badge>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('requests')}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all flex items-center gap-2 ${
                            activeTab === 'requests'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                        }`}
                    >
                        <FileEdit className="h-4 w-4" />
                        Pending Update Requests
                        {pendingRequestsCount > 0 && (
                            <Badge className="ml-1 text-xs bg-amber-500 hover:bg-amber-600 text-white font-bold">
                                {pendingRequestsCount}
                            </Badge>
                        )}
                    </button>
                </div>

                {activeTab === 'organizations' && (
                    <>

                {/* Department Cards Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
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
                    <Card
                        className={`border-border shadow-sm hover:shadow-md transition-all cursor-pointer group ${selectedDept === 'institutional' ? 'ring-2 ring-primary' : ''}`}
                        onClick={() => setSelectedDept(selectedDept === 'institutional' ? 'all' : 'institutional')}
                    >
                        <CardContent className="p-3 flex flex-col items-center text-center gap-2">
                            <div className="p-2 rounded-xl bg-primary/10 text-primary group-hover:scale-110 transition-transform">
                                <Building2 className="h-4 w-4" />
                            </div>
                            <div className="space-y-0.5">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Inst.</p>
                                <p className="text-lg font-black leading-none">{institutionalCount}</p>
                            </div>
                        </CardContent>
                    </Card>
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

                        {/* Status & Department Filter Controls */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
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
                                <button
                                    type="button"
                                    onClick={() => setSelectedDept('institutional')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                                        selectedDept === 'institutional'
                                            ? 'bg-background shadow text-foreground'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    Institutional
                                    <span className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full ${selectedDept === 'institutional' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                        {institutionalCount}
                                    </span>
                                </button>
                            </div>

                            {/* Status Filter Pills */}
                            <div className="flex items-center gap-1 bg-muted/40 rounded-xl p-1 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setSelectedStatus('all')}
                                    className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                                        selectedStatus === 'all'
                                            ? 'bg-background shadow text-foreground'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    All ({stats.total})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedStatus('pending')}
                                    className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                                        selectedStatus === 'pending'
                                            ? 'bg-background shadow text-amber-600 font-bold'
                                            : 'text-muted-foreground hover:text-amber-600'
                                    }`}
                                >
                                    Pending ({pendingCount})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedStatus('approved')}
                                    className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                                        selectedStatus === 'approved'
                                            ? 'bg-background shadow text-emerald-600 font-bold'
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
                                    <TableHead className="font-bold">Organization</TableHead>
                                    <TableHead className="font-bold">Contact Email</TableHead>
                                    <TableHead className="font-bold">Affiliation</TableHead>
                                    <TableHead className="font-bold text-center">Status</TableHead>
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
                                                {getOrganizationAffiliationLabel(org.affiliation_type, org.department)}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            {org.status === 'approved' && (
                                                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] gap-1">
                                                    <CheckCircle2 className="h-3 w-3" /> Approved
                                                </Badge>
                                            )}
                                            {org.status === 'pending' && (
                                                <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[10px] gap-1">
                                                    <Clock className="h-3 w-3" /> Pending
                                                </Badge>
                                            )}
                                            {org.status === 'rejected' && (
                                                <Badge className="bg-destructive/15 text-destructive border-destructive/30 text-[10px] gap-1">
                                                    <XCircle className="h-3 w-3" /> Rejected
                                                </Badge>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-center text-sm font-medium">{org.events_count ?? 0}</TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                {org.status === 'pending' && (
                                                    <>
                                                        <Button
                                                            size="sm"
                                                            className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5 gap-1 shadow-sm"
                                                            onClick={() => handleStatusChange(org, 'approved')}
                                                        >
                                                            <Check className="h-3.5 w-3.5" /> Approve
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            className="h-8 text-destructive border-destructive/30 hover:bg-destructive/10 text-xs px-2.5 gap-1"
                                                            onClick={() => handleStatusChange(org, 'rejected')}
                                                        >
                                                            <X className="h-3.5 w-3.5" /> Reject
                                                        </Button>
                                                    </>
                                                )}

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
                                                            <Eye className="h-4 w-4" /> View Details
                                                        </DropdownMenuItem>
                                                        {org.status !== 'approved' && (
                                                            <DropdownMenuItem className="gap-2 cursor-pointer text-emerald-600" onClick={() => handleStatusChange(org, 'approved')}>
                                                                <Check className="h-4 w-4" /> Mark as Approved
                                                            </DropdownMenuItem>
                                                        )}
                                                        {org.status !== 'pending' && (
                                                            <DropdownMenuItem className="gap-2 cursor-pointer text-amber-600" onClick={() => handleStatusChange(org, 'pending')}>
                                                                <Clock className="h-4 w-4" /> Mark as Pending
                                                            </DropdownMenuItem>
                                                        )}
                                                        {org.status !== 'rejected' && (
                                                            <DropdownMenuItem className="gap-2 cursor-pointer text-destructive" onClick={() => handleStatusChange(org, 'rejected')}>
                                                                <XCircle className="h-4 w-4" /> Mark as Rejected
                                                            </DropdownMenuItem>
                                                        )}
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem className="gap-2 cursor-pointer text-destructive" onClick={() => remove(org)}>
                                                            <Trash2 className="h-4 w-4" /> Delete
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {filteredOrganizations.length === 0 && (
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
            </>
        )}

        {activeTab === 'requests' && (
            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h3 className="text-lg font-bold">Profile Update Requests</h3>
                        <p className="text-sm text-muted-foreground">
                            Review requested changes to official organization names, acronyms, and affiliations.
                        </p>
                    </div>
                    {pendingRequestsCount > 0 && (
                        <Badge variant="outline" className="text-xs border-amber-500/30 text-amber-600 bg-amber-500/10 font-bold self-start sm:self-auto">
                            {pendingRequestsCount} pending review
                        </Badge>
                    )}
                </div>

                {pendingRequestsCount === 0 ? (
                    <Card className="border-border">
                        <CardContent className="p-12 text-center space-y-3">
                            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                                <CheckCircle2 className="h-8 w-8" />
                            </div>
                            <h3 className="text-lg font-bold">No Pending Update Requests</h3>
                            <p className="text-sm text-muted-foreground max-w-md mx-auto">
                                All campus organization profile changes have been reviewed. When an organization submits changes to their name, acronym, or affiliation, they will appear here.
                            </p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {pendingRequests.map((req) => (
                            <Card key={req.id} className="border-border shadow-sm overflow-hidden">
                                <CardHeader className="bg-muted/30 border-b py-4 px-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-12 w-12 rounded-2xl border border-border">
                                            <AvatarImage src={req.organization.logo ?? undefined} />
                                            <AvatarFallback className="bg-primary/10 text-primary font-bold text-sm rounded-2xl">
                                                {(req.organization.acronym || req.organization.name).substring(0, 2)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div>
                                            <CardTitle className="text-base font-bold flex items-center gap-2 flex-wrap">
                                                <span>{req.organization.name}</span>
                                                {req.organization.acronym && (
                                                    <Badge variant="secondary" className="text-xs font-semibold">
                                                        {req.organization.acronym}
                                                    </Badge>
                                                )}
                                            </CardTitle>
                                            <CardDescription className="text-xs">
                                                {req.organization.email} • Submitted {req.created_at ? new Date(req.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'recently'}
                                            </CardDescription>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            size="sm"
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 rounded-xl shadow-xs"
                                            onClick={() => setConfirmApproveRequest(req)}
                                        >
                                            <Check className="h-4 w-4" /> Approve Changes
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="border-destructive/30 text-destructive hover:bg-destructive/10 gap-1.5 rounded-xl"
                                            onClick={() => {
                                                setRejectingRequest(req);
                                                setRejectionNotes('');
                                            }}
                                        >
                                            <XCircle className="h-4 w-4" /> Reject
                                        </Button>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-6">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {/* Organization Name Comparison */}
                                        <div className="space-y-2 p-4 rounded-xl bg-muted/40 border border-border/50">
                                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                                Organization Name
                                            </span>
                                            <div className="space-y-1.5 text-sm">
                                                <div className="text-xs text-muted-foreground flex items-center gap-1">
                                                    <span>Current:</span>
                                                    <span className="line-through">{req.old_name}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                                                    <ArrowRight className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                                    <span className={req.old_name !== req.requested_name ? 'text-emerald-600 dark:text-emerald-400 font-bold' : ''}>
                                                        {req.requested_name}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Acronym Comparison */}
                                        <div className="space-y-2 p-4 rounded-xl bg-muted/40 border border-border/50">
                                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                                Acronym
                                            </span>
                                            <div className="space-y-1.5 text-sm">
                                                <div className="text-xs text-muted-foreground flex items-center gap-1">
                                                    <span>Current:</span>
                                                    <span className="line-through">{req.old_acronym || 'None'}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                                                    <ArrowRight className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                                    <span className={req.old_acronym !== req.requested_acronym ? 'text-emerald-600 dark:text-emerald-400 font-bold' : ''}>
                                                        {req.requested_acronym || 'None'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Affiliation / Department Comparison */}
                                        <div className="space-y-2 p-4 rounded-xl bg-muted/40 border border-border/50">
                                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                                Affiliation & Campus
                                            </span>
                                            <div className="space-y-1.5 text-sm">
                                                <div className="text-xs text-muted-foreground flex items-center gap-1">
                                                    <span>Current:</span>
                                                    <span className="line-through">{req.old_affiliation_label}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                                                    <ArrowRight className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                                    <span className={req.old_affiliation_label !== req.requested_affiliation_label ? 'text-emerald-600 dark:text-emerald-400 font-bold' : ''}>
                                                        {req.requested_affiliation_label}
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
    <Dialog open={Boolean(confirmApproveRequest)} onOpenChange={(open) => !open && setConfirmApproveRequest(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 mb-2">
                    <CheckCircle2 className="h-6 w-6" />
                </div>
                <DialogTitle className="text-center text-lg">Approve Detail Changes?</DialogTitle>
                <DialogDescription className="text-center text-sm">
                    This will immediately apply the requested changes to{' '}
                    <span className="font-semibold text-foreground">{confirmApproveRequest?.organization.name}</span>{' '}
                    and notify the organization via email.
                </DialogDescription>
            </DialogHeader>
            <DialogFooter className="sm:justify-center gap-2 mt-4">
                <Button variant="outline" onClick={() => setConfirmApproveRequest(null)} disabled={isProcessingRequest} className="rounded-xl">
                    Cancel
                </Button>
                <Button
                    className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
                    onClick={handleApproveRequest}
                    disabled={isProcessingRequest}
                >
                    {isProcessingRequest ? 'Approving...' : 'Yes, Approve Changes'}
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    {/* Modal: Confirm Reject Update Request */}
    <Dialog open={Boolean(rejectingRequest)} onOpenChange={(open) => !open && setRejectingRequest(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-2">
                    <XCircle className="h-6 w-6" />
                </div>
                <DialogTitle className="text-center text-lg">Decline Update Request</DialogTitle>
                <DialogDescription className="text-center text-sm">
                    Decline the profile changes requested by{' '}
                    <span className="font-semibold text-foreground">{rejectingRequest?.organization.name}</span>.
                    The organization will be notified with your feedback.
                </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-2">
                <Label htmlFor="reject_reason" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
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
            <DialogFooter className="sm:justify-end gap-2 mt-2">
                <Button variant="outline" onClick={() => setRejectingRequest(null)} disabled={isProcessingRequest} className="rounded-xl">
                    Cancel
                </Button>
                <Button
                    variant="destructive"
                    onClick={handleRejectRequest}
                    disabled={isProcessingRequest}
                    className="rounded-xl"
                >
                    {isProcessingRequest ? 'Rejecting...' : 'Decline Request'}
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</AppLayout>
    );
}
