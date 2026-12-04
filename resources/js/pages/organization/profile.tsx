import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Building2,
    Mail,
    Info,
    Calendar,
    Users,
    ShieldCheck,
    Globe,
    MapPin,
    Hash,
    FileText,
    Trash2,
    UserPlus,
    UserCog,
    Pencil,
    Search,
    Loader2,
    Clock,
    XCircle,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import {
    destroy as destroyOfficer,
    searchStudents,
    store as storeOfficer,
    update as updateOfficer,
} from '@/actions/App/Http/Controllers/Organization/OfficerController';
import {
    cancelUpdateRequest,
    update,
} from '@/actions/App/Http/Controllers/Organization/ProfileController';
import AvatarUpload from '@/components/avatar-upload';
import OfficerDutySelector from '@/components/officer-duty-selector';
import { OrganizationAffiliationFields } from '@/components/organization-affiliation-fields';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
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
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getDepartmentColors } from '@/config/department-colors';
import { useDepartmentCatalog } from '@/hooks/use-academic-catalog';
import AppLayout from '@/layouts/app-layout';
import {
    store as avatarStore,
    destroy as avatarDestroy,
} from '@/routes/organization/avatar';
import type { BreadcrumbItem, DutyOption } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'My Organization', href: '/organization/profile' },
];

interface OfficerStudent {
    id: number;
    name: string;
    email: string;
    avatar: string | null;
    student_number: string | null;
    department: string | null;
}

interface Officer {
    id: number;
    position: string;
    duties: string[];
    student: OfficerStudent;
}

interface PendingUpdateRequest {
    id: number;
    name: string;
    acronym: string | null;
    affiliation_type: 'college' | 'institutional';
    department: string | null;
    affiliation_label: string;
    status: string;
    created_at: string | null;
}

interface RejectedRequest {
    id: number;
    name: string;
    admin_notes: string | null;
    reviewed_at: string | null;
}

interface OrganizationProfileProps {
    stats: {
        events: number;
        participants: number;
        officers: number;
    };
    officers: Officer[];
    duty_options: DutyOption[];
    pending_update_request?: PendingUpdateRequest | null;
    latest_rejected_request?: RejectedRequest | null;
}

interface ProfileFormData {
    name: string;
    acronym: string;
    affiliation_type: 'college' | 'institutional';
    department: string;
    description: string;
    office_location: string;
}

interface StudentSearchResult {
    id: number;
    name: string;
    email: string;
    avatar: string | null;
    student_number: string | null;
    department: string | null;
}

export default function OrganizationProfile({
    stats,
    officers,
    duty_options,
    pending_update_request,
    latest_rejected_request,
}: OrganizationProfileProps) {
    const { getOrganizationAffiliationLabel } = useDepartmentCatalog();
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.user.department);
    const affiliationLabel = getOrganizationAffiliationLabel(
        typeof auth.user.affiliation_type === 'string'
            ? auth.user.affiliation_type
            : null,
        auth.user.department,
    );

    const { data, setData, patch, processing, recentlySuccessful, errors } =
        useForm<ProfileFormData>({
            name: pending_update_request?.name ?? auth.user.name,
            acronym:
                (pending_update_request
                    ? pending_update_request.acronym
                    : auth.user.acronym) ?? '',
            affiliation_type:
                (pending_update_request
                    ? pending_update_request.affiliation_type
                    : auth.user.affiliation_type) === 'institutional'
                    ? 'institutional'
                    : 'college',
            department:
                (pending_update_request
                    ? pending_update_request.department
                    : auth.user.department) ?? '',
            description: auth.user.description ?? '',
            office_location:
                (auth.user.office_location as string | undefined) ?? '',
        });

    const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
    const [isCancelling, setIsCancelling] = useState(false);
    const [dismissRejected, setDismissRejected] = useState(false);

    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<StudentSearchResult[]>(
        [],
    );
    const [isSearching, setIsSearching] = useState(false);
    const [selectedStudent, setSelectedStudent] =
        useState<StudentSearchResult | null>(null);
    const [newPosition, setNewPosition] = useState('');
    const [newDuties, setNewDuties] = useState<string[]>([]);
    const [addErrors, setAddErrors] = useState<Record<string, string>>({});
    const [isAdding, setIsAdding] = useState(false);

    const [editingOfficer, setEditingOfficer] = useState<Officer | null>(null);
    const [editPosition, setEditPosition] = useState('');
    const [editDuties, setEditDuties] = useState<string[]>([]);
    const [isUpdating, setIsUpdating] = useState(false);
    const [editErrors, setEditErrors] = useState<Record<string, string>>({});
    const [searchError, setSearchError] = useState('');

    useEffect(() => {
        if (!isAddDialogOpen || selectedStudent) {
            return;
        }

        const query = searchQuery.trim();

        if (query.length < 2) {
            setSearchResults([]);
            setIsSearching(false);

            return;
        }

        const controller = new AbortController();
        setSearchResults([]);
        setSearchError('');
        setIsSearching(true);
        const timer = window.setTimeout(async () => {
            try {
                const response = await fetch(
                    searchStudents.url({ query: { q: query } }),
                    {
                        headers: { Accept: 'application/json' },
                        credentials: 'same-origin',
                        signal: controller.signal,
                    },
                );

                if (!response.ok) {
                    throw new Error('Search failed');
                }

                const payload = (await response.json()) as {
                    data: StudentSearchResult[];
                };
                if (!controller.signal.aborted) setSearchResults(payload.data);
            } catch {
                if (!controller.signal.aborted)
                    setSearchError(
                        'Student search is unavailable. Please try again.',
                    );
            } finally {
                if (!controller.signal.aborted) setIsSearching(false);
            }
        }, 300);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [searchQuery, isAddDialogOpen, selectedStudent]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        patch(update.url(), { preserveScroll: true });
    };

    const handleCancelRequest = () => {
        if (!pending_update_request) return;
        setIsCancelling(true);
        router.delete(
            cancelUpdateRequest.url({
                updateRequest: pending_update_request.id,
            }),
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsCancelDialogOpen(false);
                    setData({
                        name: auth.user.name,
                        acronym: auth.user.acronym ?? '',
                        affiliation_type:
                            auth.user.affiliation_type === 'institutional'
                                ? 'institutional'
                                : 'college',
                        department: auth.user.department ?? '',
                        description: auth.user.description ?? '',
                    });
                },
                onFinish: () => setIsCancelling(false),
            },
        );
    };

    const resetAddDialog = () => {
        setSearchQuery('');
        setSearchResults([]);
        setSelectedStudent(null);
        setNewPosition('');
        setNewDuties([]);
        setAddErrors({});
        setIsSearching(false);
        setSearchError('');
    };

    const handleAddOfficer = (e: React.FormEvent) => {
        e.preventDefault();

        if (!selectedStudent) {
            setAddErrors({ student_id: 'Select a student to add.' });

            return;
        }

        setIsAdding(true);
        setAddErrors({});

        router.post(
            storeOfficer.url(),
            {
                student_id: selectedStudent.id,
                position: newPosition,
                duties: newDuties,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsAddDialogOpen(false);
                    resetAddDialog();
                },
                onError: (formErrors) => {
                    setAddErrors(formErrors as Record<string, string>);
                    document
                        .getElementById(
                            formErrors.student_id
                                ? 'student-search'
                                : 'new-position',
                        )
                        ?.focus();
                },
                onFinish: () => setIsAdding(false),
            },
        );
    };

    const [confirmRemoveOfficer, setConfirmRemoveOfficer] =
        useState<Officer | null>(null);

    const handleConfirmRemoveOfficer = () => {
        if (!confirmRemoveOfficer) return;
        const officer = confirmRemoveOfficer;
        setConfirmRemoveOfficer(null);
        router.delete(destroyOfficer.url(officer.id), { preserveScroll: true });
    };

    const handleRemoveOfficer = (officer: Officer) => {
        setConfirmRemoveOfficer(officer);
    };

    const handleUpdatePosition = (e: React.FormEvent) => {
        e.preventDefault();

        if (!editingOfficer) {
            return;
        }

        setIsUpdating(true);
        setEditErrors({});

        router.patch(
            updateOfficer.url(editingOfficer.id),
            { position: editPosition, duties: editDuties },
            {
                preserveScroll: true,
                onSuccess: () => setEditingOfficer(null),
                onError: (formErrors) => {
                    setEditErrors(formErrors as Record<string, string>);
                    document.getElementById('edit-position')?.focus();
                },
                onFinish: () => setIsUpdating(false),
            },
        );
    };

    const statCards = [
        {
            label: 'Total Events',
            value: String(stats.events),
            icon: Calendar,
            color: 'text-blue-500',
            bg: 'bg-blue-500/10',
        },
        {
            label: 'Participants',
            value: String(stats.participants),
            icon: Users,
            color: 'text-green-500',
            bg: 'bg-green-500/10',
        },
        {
            label: 'Officers',
            value: String(stats.officers),
            icon: UserCog,
            color: 'text-purple-500',
            bg: 'bg-purple-500/10',
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Organization" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="group relative">
                    <div
                        className={`relative h-28 overflow-hidden rounded-3xl border border-primary/10 md:h-32 ${deptColors.iconBg}`}
                    >
                        <div className="bg-grid-white/5 absolute inset-0" />
                        <div className="absolute inset-0 bg-linear-to-r from-primary/20 via-transparent to-transparent" />
                    </div>
                    <div className="mt-4 flex flex-col gap-4 px-4 pb-2 md:flex-row md:items-end md:gap-6 md:px-6">
                        <div className="relative h-20 w-20 shrink-0 md:h-24 md:w-24">
                            <AvatarUpload
                                currentAvatar={auth.user.avatar ?? null}
                                fallback={auth.user.name.substring(0, 1)}
                                uploadUrl={avatarStore.url()}
                                deleteUrl={avatarDestroy.url()}
                                avatarType={auth.user.avatar_type}
                                className="h-full w-full rounded-2xl border-4 border-background bg-background shadow-lg"
                            />
                        </div>
                        <div className="flex-1 space-y-1 pb-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-2xl font-black tracking-tight md:text-3xl">
                                    {data.name}
                                </h2>
                                <Badge
                                    variant="secondary"
                                    className={`${deptColors.className} flex items-center gap-1 border-current/20`}
                                >
                                    <Building2 className="h-3 w-3" />{' '}
                                    Organization
                                </Badge>
                            </div>
                            <div className="flex items-center gap-4 text-sm font-medium text-muted-foreground">
                                <span className="flex items-center gap-1">
                                    <Building2 className="h-4 w-4" />{' '}
                                    {affiliationLabel}
                                </span>
                                <span className="hidden items-center gap-1 md:flex">
                                    <Hash className="h-4 w-4" />{' '}
                                    {data.acronym || 'ORG'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {statCards.map((stat, i) => (
                        <Card
                            key={i}
                            className="border-border shadow-sm transition-shadow hover:shadow-md"
                        >
                            <CardContent className="flex items-center gap-4 p-6">
                                <div className={`rounded-2xl p-3 ${stat.bg}`}>
                                    <stat.icon
                                        className={`h-6 w-6 ${stat.color}`}
                                    />
                                </div>
                                <div>
                                    <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                        {stat.label}
                                    </p>
                                    <p className="text-2xl font-black">
                                        {stat.value}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                <form onSubmit={submit} className="space-y-12">
                    <section className="scroll-mt-24">
                        <Card className="border-border shadow-sm">
                            <CardHeader className="border-b py-4">
                                <CardTitle className="text-md flex items-center gap-2">
                                    <FileText className="h-5 w-5 text-primary" />{' '}
                                    Organization Details
                                </CardTitle>
                                <CardDescription>
                                    Update your organization's public
                                    information.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-8">
                                <div className="space-y-8">
                                    {pending_update_request && (
                                        <div className="space-y-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
                                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                                <div className="flex items-center gap-3">
                                                    <div className="rounded-xl bg-amber-500/20 p-2 text-amber-600 dark:text-amber-400">
                                                        <Clock className="h-5 w-5" />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                                                            Organization Details
                                                            Update Pending Admin
                                                            Approval
                                                        </h4>
                                                        <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                                                            Submitted{' '}
                                                            {pending_update_request.created_at
                                                                ? new Date(
                                                                      pending_update_request.created_at,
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
                                                            . Your current
                                                            details remain
                                                            active publicly
                                                            until approved.
                                                        </p>
                                                    </div>
                                                </div>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() =>
                                                        setIsCancelDialogOpen(
                                                            true,
                                                        )
                                                    }
                                                    className="shrink-0 rounded-xl border-amber-500/40 text-amber-800 hover:bg-amber-500/20 dark:text-amber-200"
                                                >
                                                    Cancel Request
                                                </Button>
                                            </div>

                                            <div className="grid grid-cols-1 gap-3 border-t border-amber-500/20 pt-3 text-xs sm:grid-cols-3">
                                                <div className="space-y-1">
                                                    <span className="text-[10px] font-bold tracking-wider text-amber-800/70 uppercase dark:text-amber-300/70">
                                                        Requested Name
                                                    </span>
                                                    <p className="font-semibold text-foreground">
                                                        {
                                                            pending_update_request.name
                                                        }
                                                    </p>
                                                </div>
                                                <div className="space-y-1">
                                                    <span className="text-[10px] font-bold tracking-wider text-amber-800/70 uppercase dark:text-amber-300/70">
                                                        Requested Acronym
                                                    </span>
                                                    <p className="font-semibold text-foreground">
                                                        {pending_update_request.acronym ||
                                                            '—'}
                                                    </p>
                                                </div>
                                                <div className="space-y-1">
                                                    <span className="text-[10px] font-bold tracking-wider text-amber-800/70 uppercase dark:text-amber-300/70">
                                                        Requested Affiliation
                                                    </span>
                                                    <p className="font-semibold text-foreground">
                                                        {
                                                            pending_update_request.affiliation_label
                                                        }
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {latest_rejected_request &&
                                        !pending_update_request &&
                                        !dismissRejected && (
                                            <div className="flex items-start justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-xs">
                                                <div className="flex items-start gap-3">
                                                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                                                    <div className="space-y-1">
                                                        <h4 className="font-bold text-destructive">
                                                            Previous Update
                                                            Request Declined
                                                        </h4>
                                                        <p className="text-muted-foreground">
                                                            Your previous
                                                            request to change
                                                            organization details
                                                            was not approved by
                                                            an administrator.
                                                        </p>
                                                        {latest_rejected_request.admin_notes && (
                                                            <p className="rounded-lg border border-destructive/20 bg-background/50 p-2.5 text-foreground italic">
                                                                "
                                                                {
                                                                    latest_rejected_request.admin_notes
                                                                }
                                                                "
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
                                                    onClick={() =>
                                                        setDismissRejected(true)
                                                    }
                                                >
                                                    <X className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        )}

                                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="org_name"
                                                className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                            >
                                                Organization Name
                                            </Label>
                                            <Input
                                                id="org_name"
                                                className="h-11 bg-muted/30 shadow-xs focus-visible:ring-primary"
                                                value={data.name}
                                                maxLength={255}
                                                onChange={(e) =>
                                                    setData(
                                                        'name',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Enter full organization name"
                                            />
                                            {errors.name && (
                                                <p className="text-sm text-destructive">
                                                    {errors.name}
                                                </p>
                                            )}
                                        </div>

                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="acronym"
                                                className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                            >
                                                Acronym
                                            </Label>
                                            <Input
                                                id="acronym"
                                                className="h-11 bg-muted/30 shadow-xs focus-visible:ring-primary"
                                                value={data.acronym}
                                                maxLength={50}
                                                onChange={(e) =>
                                                    setData(
                                                        'acronym',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="e.g. CCSC"
                                            />
                                            {errors.acronym && (
                                                <p className="text-sm text-destructive">
                                                    {errors.acronym}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <OrganizationAffiliationFields
                                        affiliationType={data.affiliation_type}
                                        department={data.department}
                                        errors={{
                                            affiliation_type:
                                                errors.affiliation_type,
                                            department: errors.department,
                                        }}
                                        onAffiliationTypeChange={(value) => {
                                            setData('affiliation_type', value);
                                            if (value === 'institutional') {
                                                setData('department', '');
                                            }
                                        }}
                                        onDepartmentChange={(value) =>
                                            setData('department', value)
                                        }
                                    />

                                    <div className="grid gap-2">
                                        <Label
                                            htmlFor="description"
                                            className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                        >
                                            Description
                                        </Label>
                                        <Textarea
                                            id="description"
                                            className="min-h-[120px] resize-none bg-muted/30 shadow-xs focus-visible:ring-primary"
                                            value={data.description}
                                            maxLength={2000}
                                            onChange={(e) =>
                                                setData(
                                                    'description',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Tell students about your organization..."
                                        />
                                        {errors.description && (
                                            <p className="text-sm text-destructive">
                                                {errors.description}
                                            </p>
                                        )}
                                    </div>

                                    <div className="grid gap-2">
                                        <div className="flex items-center justify-between">
                                            <Label
                                                htmlFor="office_location"
                                                className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                            >
                                                <MapPin className="h-3.5 w-3.5 text-primary" />{' '}
                                                Office Location / Headquarters
                                            </Label>
                                            <span className="text-[11px] font-normal text-muted-foreground">
                                                Updates immediately
                                            </span>
                                        </div>
                                        <Input
                                            id="office_location"
                                            className="h-11 bg-muted/30 shadow-xs focus-visible:ring-primary"
                                            value={data.office_location}
                                            maxLength={255}
                                            onChange={(e) =>
                                                setData(
                                                    'office_location',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="e.g. Student Center Rm 204, OSAS Hub Desk 3, or Beside CCS Lab 2"
                                        />
                                        <p className="text-[11px] text-muted-foreground">
                                            Let students know where your office,
                                            headquarters, or desk is located on
                                            campus.
                                        </p>
                                        {errors.office_location && (
                                            <p className="text-sm text-destructive">
                                                {errors.office_location}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-col items-center justify-between gap-4 border-t pt-6 md:flex-row">
                                        <div className="max-w-sm space-y-1 text-xs text-muted-foreground">
                                            <p className="flex items-center gap-1.5 font-medium text-foreground">
                                                <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                                                Name, acronym, and affiliation
                                                changes require admin approval.
                                            </p>
                                            <p className="text-[11px]">
                                                {recentlySuccessful
                                                    ? 'Your changes have been submitted.'
                                                    : 'Description and office location update immediately. Other details take effect after administrator approval.'}
                                            </p>
                                        </div>
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="h-11 w-full rounded-xl px-6 shadow-lg shadow-primary/20 md:w-auto"
                                        >
                                            {processing
                                                ? 'Saving...'
                                                : pending_update_request
                                                  ? 'Update Pending Request'
                                                  : 'Save Changes'}
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </section>

                    <section className="scroll-mt-24">
                        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                            <Card className="overflow-hidden border-border shadow-sm">
                                <CardHeader className="border-b bg-muted/30 py-4">
                                    <CardTitle className="flex items-center gap-2 text-sm">
                                        <Info className="h-4 w-4 text-primary" />{' '}
                                        About Organization
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-6 p-6">
                                    <div className="space-y-1">
                                        <p className="text-[10px] leading-none font-bold tracking-widest text-muted-foreground uppercase">
                                            Official Name
                                        </p>
                                        <p className="text-sm font-semibold">
                                            {data.name}
                                        </p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] leading-none font-bold tracking-widest text-muted-foreground uppercase">
                                            Affiliation
                                        </p>
                                        <p className="text-sm font-semibold">
                                            {affiliationLabel}
                                        </p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] leading-none font-bold tracking-widest text-muted-foreground uppercase">
                                            Description Preview
                                        </p>
                                        <p className="text-sm leading-relaxed text-muted-foreground italic">
                                            "
                                            {data.description ||
                                                'No description provided yet.'}
                                            "
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2 border-t pt-4">
                                        <Globe className="h-4 w-4 text-muted-foreground" />
                                        <p className="text-[10px] leading-tight text-muted-foreground italic">
                                            This profile is visible to all
                                            students and faculty members.
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="border-border shadow-sm">
                                <CardHeader className="py-4">
                                    <CardTitle className="flex items-center gap-2 text-sm">
                                        <MapPin className="h-4 w-4 text-primary" />{' '}
                                        Location & Contact
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4 p-6 pt-0">
                                    <div className="flex items-start gap-3 text-sm">
                                        <div className="mt-0.5 shrink-0 rounded-lg bg-muted p-2">
                                            <Mail className="h-4 w-4 text-muted-foreground" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="mb-1 text-[10px] leading-none font-bold tracking-widest text-muted-foreground uppercase">
                                                Official Email
                                            </p>
                                            <span className="block truncate font-medium">
                                                {auth.user.email}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3 text-sm">
                                        <div className="mt-0.5 shrink-0 rounded-lg bg-muted p-2">
                                            <Building2 className="h-4 w-4 text-muted-foreground" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="mb-1 text-[10px] leading-none font-bold tracking-widest text-muted-foreground uppercase">
                                                Office Location
                                            </p>
                                            <span className="block font-medium break-words">
                                                {data.office_location ||
                                                    'No office location specified'}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3 text-sm">
                                        <div className="mt-0.5 shrink-0 rounded-lg bg-muted p-2">
                                            <Globe className="h-4 w-4 text-muted-foreground" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="mb-1 text-[10px] leading-none font-bold tracking-widest text-muted-foreground uppercase">
                                                Scope
                                            </p>
                                            <span className="block font-medium">
                                                {data.affiliation_type ===
                                                'institutional'
                                                    ? 'Campus-wide'
                                                    : `${affiliationLabel} Scope`}
                                            </span>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </section>
                </form>

                <section className="scroll-mt-24">
                    <Card className="border-border shadow-sm">
                        <CardHeader className="flex flex-row items-center justify-between border-b py-4">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Users className="h-5 w-5 text-primary" />{' '}
                                    Organization Officers
                                </CardTitle>
                                <CardDescription>
                                    Link student accounts as officers, then
                                    choose which tools they can use from their
                                    student account.
                                </CardDescription>
                            </div>
                            <Dialog
                                open={isAddDialogOpen}
                                onOpenChange={(open) => {
                                    if (isAdding) return;
                                    setIsAddDialogOpen(open);
                                    if (!open) {
                                        resetAddDialog();
                                    }
                                }}
                            >
                                <DialogTrigger asChild>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="gap-2 rounded-xl"
                                    >
                                        <UserPlus className="h-4 w-4" /> Add
                                        Officer
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-h-[92dvh] overflow-hidden rounded-2xl p-0 sm:max-w-4xl">
                                    <form
                                        onSubmit={handleAddOfficer}
                                        className="flex max-h-[92dvh] min-h-0 flex-col"
                                        noValidate
                                    >
                                        <DialogHeader className="shrink-0 border-b border-border px-6 py-5">
                                            <DialogTitle>
                                                Add officer
                                            </DialogTitle>
                                            <DialogDescription>
                                                Select a student, set their
                                                position, and choose the tools
                                                they can use.
                                            </DialogDescription>
                                        </DialogHeader>
                                        <div className="grid min-h-0 gap-6 overflow-y-auto p-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.4fr)]">
                                            <fieldset
                                                disabled={isAdding}
                                                className="min-w-0 space-y-4"
                                            >
                                                <h3 className="text-sm font-semibold">
                                                    Officer details
                                                </h3>
                                                <div className="space-y-2">
                                                    <Label htmlFor="student-search">
                                                        Search students
                                                    </Label>
                                                    <div className="relative">
                                                        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                                        <Input
                                                            id="student-search"
                                                            value={searchQuery}
                                                            maxLength={100}
                                                            onChange={(e) => {
                                                                setSearchQuery(
                                                                    e.target
                                                                        .value,
                                                                );
                                                                setSelectedStudent(
                                                                    null,
                                                                );
                                                            }}
                                                            placeholder="Name, email, or student number"
                                                            className="pl-9"
                                                            aria-invalid={Boolean(
                                                                addErrors.student_id,
                                                            )}
                                                        />
                                                        {isSearching &&
                                                            !selectedStudent && (
                                                                <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                                                            )}
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        Enter at least 2
                                                        characters to search.
                                                    </p>
                                                    {addErrors.student_id && (
                                                        <p className="text-sm text-destructive">
                                                            {
                                                                addErrors.student_id
                                                            }
                                                        </p>
                                                    )}
                                                </div>
                                                {selectedStudent ? (
                                                    <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
                                                        <div className="flex min-w-0 items-center gap-3">
                                                            <Avatar className="size-10">
                                                                <AvatarImage
                                                                    src={
                                                                        selectedStudent.avatar ??
                                                                        undefined
                                                                    }
                                                                />
                                                                <AvatarFallback>
                                                                    {selectedStudent.name.substring(
                                                                        0,
                                                                        1,
                                                                    )}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                            <div className="min-w-0">
                                                                <p className="truncate text-sm font-semibold">
                                                                    {
                                                                        selectedStudent.name
                                                                    }
                                                                </p>
                                                                <p className="truncate text-xs text-muted-foreground">
                                                                    {
                                                                        selectedStudent.email
                                                                    }
                                                                </p>
                                                                <p className="text-xs text-muted-foreground">
                                                                    {
                                                                        selectedStudent.student_number
                                                                    }
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => {
                                                                setSelectedStudent(
                                                                    null,
                                                                );
                                                                setSearchQuery(
                                                                    '',
                                                                );
                                                                document
                                                                    .getElementById(
                                                                        'student-search',
                                                                    )
                                                                    ?.focus();
                                                            }}
                                                        >
                                                            Change student
                                                        </Button>
                                                    </div>
                                                ) : (
                                                    searchQuery.trim().length >=
                                                        2 && (
                                                        <div
                                                            className="max-h-60 overflow-y-auto rounded-xl border border-border"
                                                            aria-live="polite"
                                                        >
                                                            {isSearching ? (
                                                                <p className="p-4 text-sm text-muted-foreground">
                                                                    Searching
                                                                    students...
                                                                </p>
                                                            ) : searchError ? (
                                                                <p className="p-4 text-sm text-destructive">
                                                                    {
                                                                        searchError
                                                                    }
                                                                </p>
                                                            ) : searchResults.length ===
                                                              0 ? (
                                                                <p className="p-4 text-sm text-muted-foreground">
                                                                    No matching
                                                                    students
                                                                    found.
                                                                </p>
                                                            ) : (
                                                                searchResults.map(
                                                                    (
                                                                        student,
                                                                    ) => (
                                                                        <button
                                                                            key={
                                                                                student.id
                                                                            }
                                                                            type="button"
                                                                            className="flex w-full items-start gap-3 border-b border-border p-3 text-left last:border-0 hover:bg-muted focus-visible:bg-muted focus-visible:outline-ring"
                                                                            onClick={() => {
                                                                                setSelectedStudent(
                                                                                    student,
                                                                                );
                                                                                setIsSearching(
                                                                                    false,
                                                                                );
                                                                            }}
                                                                        >
                                                                            <Avatar className="size-8">
                                                                                <AvatarImage
                                                                                    src={
                                                                                        student.avatar ??
                                                                                        undefined
                                                                                    }
                                                                                />
                                                                                <AvatarFallback>
                                                                                    {student.name.substring(
                                                                                        0,
                                                                                        1,
                                                                                    )}
                                                                                </AvatarFallback>
                                                                            </Avatar>
                                                                            <span className="min-w-0">
                                                                                <span className="block text-sm font-semibold">
                                                                                    {
                                                                                        student.name
                                                                                    }
                                                                                </span>
                                                                                <span className="block truncate text-xs text-muted-foreground">
                                                                                    {
                                                                                        student.email
                                                                                    }
                                                                                </span>
                                                                                <span className="block text-xs text-muted-foreground">
                                                                                    {
                                                                                        student.student_number
                                                                                    }{' '}
                                                                                    {student.department &&
                                                                                        ' · ' +
                                                                                            student.department}
                                                                                </span>
                                                                            </span>
                                                                        </button>
                                                                    ),
                                                                )
                                                            )}
                                                        </div>
                                                    )
                                                )}
                                                <div className="space-y-2">
                                                    <Label htmlFor="new-position">
                                                        Position
                                                    </Label>
                                                    <Input
                                                        id="new-position"
                                                        value={newPosition}
                                                        maxLength={255}
                                                        onChange={(e) =>
                                                            setNewPosition(
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="e.g. President"
                                                        aria-invalid={Boolean(
                                                            addErrors.position,
                                                        )}
                                                    />
                                                    {addErrors.position && (
                                                        <p className="text-sm text-destructive">
                                                            {addErrors.position}
                                                        </p>
                                                    )}
                                                </div>
                                            </fieldset>
                                            <div className="min-w-0 border-t border-border pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                                                <OfficerDutySelector
                                                    options={duty_options}
                                                    value={newDuties}
                                                    onChange={setNewDuties}
                                                    disabled={isAdding}
                                                />
                                                {Object.entries(addErrors)
                                                    .filter(([key]) =>
                                                        key.startsWith(
                                                            'duties',
                                                        ),
                                                    )
                                                    .map(([key, error]) => (
                                                        <p
                                                            key={key}
                                                            className="mt-2 text-sm text-destructive"
                                                        >
                                                            {error}
                                                        </p>
                                                    ))}
                                            </div>
                                        </div>
                                        <DialogFooter className="shrink-0 border-t border-border bg-muted/20 px-6 py-4">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                disabled={isAdding}
                                                onClick={() => {
                                                    setIsAddDialogOpen(false);
                                                    resetAddDialog();
                                                }}
                                            >
                                                Cancel
                                            </Button>
                                            <Button
                                                type="submit"
                                                disabled={
                                                    isAdding || !selectedStudent
                                                }
                                            >
                                                {isAdding
                                                    ? 'Adding...'
                                                    : 'Add officer'}
                                            </Button>
                                        </DialogFooter>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </CardHeader>
                        <CardContent className="p-6">
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                {officers.map((officer) => (
                                    <div
                                        key={officer.id}
                                        className="flex items-center justify-between gap-2 rounded-xl border border-border/50 p-3 transition-colors hover:bg-muted/30"
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <Avatar className="h-10 w-10 rounded-lg border">
                                                <AvatarImage
                                                    src={
                                                        officer.student
                                                            .avatar ?? undefined
                                                    }
                                                />
                                                <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
                                                    {officer.student.name.substring(
                                                        0,
                                                        1,
                                                    )}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm leading-none font-bold">
                                                    {officer.student.name}
                                                </p>
                                                <p className="mt-1 truncate text-xs text-muted-foreground">
                                                    {officer.position}
                                                </p>
                                                <p className="truncate text-[11px] text-muted-foreground/80">
                                                    {officer.student.email}
                                                </p>
                                                <p className="mt-2 text-xs text-primary">
                                                    Overview · Always included
                                                </p>
                                                <div
                                                    className="mt-2 flex flex-wrap gap-1"
                                                    aria-label="Assigned duties"
                                                >
                                                    {officer.duties.map(
                                                        (duty) => (
                                                            <Badge
                                                                key={duty}
                                                                variant="outline"
                                                                className="text-[10px] font-normal"
                                                            >
                                                                {duty_options.find(
                                                                    (option) =>
                                                                        option.id ===
                                                                        duty,
                                                                )?.label ??
                                                                    duty}
                                                            </Badge>
                                                        ),
                                                    )}
                                                    {officer.duties.length ===
                                                        0 && (
                                                        <span className="text-xs text-muted-foreground">
                                                            No optional duties
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 rounded-lg"
                                                aria-label={
                                                    'Edit ' +
                                                    officer.student.name
                                                }
                                                onClick={() => {
                                                    setEditingOfficer(officer);
                                                    setEditPosition(
                                                        officer.position,
                                                    );
                                                    setEditDuties(
                                                        officer.duties ?? [],
                                                    );
                                                    setEditErrors({});
                                                }}
                                            >
                                                <Pencil className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                onClick={() =>
                                                    handleRemoveOfficer(officer)
                                                }
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                                {officers.length === 0 && (
                                    <div className="col-span-full rounded-2xl border-2 border-dashed border-border py-8 text-center">
                                        <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground/30" />
                                        <p className="text-sm font-medium text-muted-foreground">
                                            No officers added yet.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </section>

                <Dialog
                    open={editingOfficer !== null}
                    onOpenChange={(open) => {
                        if (!open && !isUpdating) {
                            setEditingOfficer(null);
                        }
                    }}
                >
                    <DialogContent className="max-h-[92dvh] overflow-hidden rounded-2xl p-0 sm:max-w-4xl">
                        <form
                            onSubmit={handleUpdatePosition}
                            className="flex max-h-[92dvh] min-h-0 flex-col"
                            noValidate
                        >
                            <DialogHeader className="shrink-0 border-b border-border px-6 py-5">
                                <DialogTitle>Edit officer</DialogTitle>
                                <DialogDescription>
                                    Update this officer’s position and access to
                                    your organization’s tools.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid min-h-0 gap-6 overflow-y-auto p-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.4fr)]">
                                <fieldset
                                    disabled={isUpdating}
                                    className="min-w-0 space-y-4"
                                >
                                    <h3 className="text-sm font-semibold">
                                        Officer details
                                    </h3>
                                    {editingOfficer && (
                                        <div className="rounded-xl border border-border bg-muted/20 p-3">
                                            <p className="text-sm font-semibold">
                                                {editingOfficer.student.name}
                                            </p>
                                            <p className="mt-1 truncate text-xs text-muted-foreground">
                                                {editingOfficer.student.email}
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                {
                                                    editingOfficer.student
                                                        .student_number
                                                }
                                            </p>
                                        </div>
                                    )}
                                    <div className="space-y-2">
                                        <Label htmlFor="edit-position">
                                            Position
                                        </Label>
                                        <Input
                                            id="edit-position"
                                            value={editPosition}
                                            maxLength={255}
                                            onChange={(e) =>
                                                setEditPosition(e.target.value)
                                            }
                                            aria-invalid={Boolean(
                                                editErrors.position,
                                            )}
                                        />
                                        {editErrors.position && (
                                            <p className="text-sm text-destructive">
                                                {editErrors.position}
                                            </p>
                                        )}
                                    </div>
                                </fieldset>
                                <div className="min-w-0 border-t border-border pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                                    <OfficerDutySelector
                                        options={duty_options}
                                        value={editDuties}
                                        onChange={setEditDuties}
                                        disabled={isUpdating}
                                    />
                                    {Object.entries(editErrors)
                                        .filter(([key]) =>
                                            key.startsWith('duties'),
                                        )
                                        .map(([key, error]) => (
                                            <p
                                                key={key}
                                                className="mt-2 text-sm text-destructive"
                                            >
                                                {error}
                                            </p>
                                        ))}
                                </div>
                            </div>
                            <DialogFooter className="shrink-0 border-t border-border bg-muted/20 px-6 py-4">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={isUpdating}
                                    onClick={() => setEditingOfficer(null)}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={isUpdating}>
                                    {isUpdating ? 'Saving...' : 'Save officer'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                <section className="scroll-mt-24 pb-12">
                    <Card className="border-border shadow-sm">
                        <CardHeader className="border-b py-4">
                            <CardTitle className="text-md flex items-center gap-2">
                                <Mail className="h-5 w-5 text-primary" />{' '}
                                Account Settings
                            </CardTitle>
                            <CardDescription>
                                Manage your organization's credentials.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="p-8">
                            <div className="grid gap-6">
                                <div className="grid gap-2">
                                    <Label
                                        htmlFor="email"
                                        className="text-xs font-bold tracking-wider text-muted-foreground uppercase"
                                    >
                                        Email Address
                                    </Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        className="h-11 cursor-not-allowed border-dashed bg-muted/10 opacity-70 shadow-xs"
                                        defaultValue={auth.user.email}
                                        disabled
                                    />
                                    <p className="text-[10px] text-muted-foreground italic">
                                        Contact administrator to change your
                                        registered email.
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </section>
            </div>

            {/* Modal: Confirm Remove Officer */}
            <Dialog
                open={Boolean(confirmRemoveOfficer)}
                onOpenChange={(open) => !open && setConfirmRemoveOfficer(null)}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                            <AlertTriangle className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">
                            Remove Officer?
                        </DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Are you sure you want to remove{' '}
                            <span className="font-semibold text-foreground">
                                {confirmRemoveOfficer?.student.name}
                            </span>{' '}
                            as an officer of this organization?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2 sm:justify-center">
                        <Button
                            variant="outline"
                            onClick={() => setConfirmRemoveOfficer(null)}
                            className="rounded-xl"
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleConfirmRemoveOfficer}
                            className="rounded-xl"
                        >
                            Remove Officer
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal: Confirm Cancel Update Request */}
            <Dialog
                open={isCancelDialogOpen}
                onOpenChange={setIsCancelDialogOpen}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600">
                            <Clock className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">
                            Withdraw Update Request?
                        </DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Are you sure you want to cancel this pending details
                            update request? Your current public profile will
                            remain unchanged.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2 sm:justify-center">
                        <Button
                            variant="outline"
                            onClick={() => setIsCancelDialogOpen(false)}
                            disabled={isCancelling}
                            className="rounded-xl"
                        >
                            Keep Request
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleCancelRequest}
                            disabled={isCancelling}
                            className="rounded-xl"
                        >
                            {isCancelling
                                ? 'Cancelling...'
                                : 'Yes, Withdraw Request'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
