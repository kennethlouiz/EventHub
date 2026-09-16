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
} from 'lucide-react';
import { useEffect, useState } from 'react';

import {
    destroy as destroyOfficer,
    searchStudents,
    store as storeOfficer,
    update as updateOfficer,
} from '@/actions/App/Http/Controllers/Organization/OfficerController';
import { update } from '@/actions/App/Http/Controllers/Organization/ProfileController';
import { store as avatarStore, destroy as avatarDestroy } from '@/routes/organization/avatar';
import AvatarUpload from '@/components/avatar-upload';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { OrganizationAffiliationFields } from '@/components/organization-affiliation-fields';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getDepartmentColors, getOrganizationAffiliationLabel } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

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

interface DutyOption {
    id: string;
    label: string;
}

interface OrganizationProfileProps {
    stats: {
        events: number;
        participants: number;
        officers: number;
    };
    officers: Officer[];
    duty_options: DutyOption[];
}

interface ProfileFormData {
    name: string;
    acronym: string;
    affiliation_type: 'college' | 'institutional';
    department: string;
    description: string;
}

interface StudentSearchResult {
    id: number;
    name: string;
    email: string;
    avatar: string | null;
    student_number: string | null;
    department: string | null;
}

function toggleDuty(duties: string[], duty: string): string[] {
    if (duties.includes(duty)) {
        return duties.filter((item) => item !== duty);
    }

    return [...duties, duty];
}

export default function OrganizationProfile({ stats, officers, duty_options }: OrganizationProfileProps) {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.user.department);
    const affiliationLabel = getOrganizationAffiliationLabel(
        typeof auth.user.affiliation_type === 'string' ? auth.user.affiliation_type : null,
        auth.user.department,
    );

    const { data, setData, patch, processing, recentlySuccessful, errors } = useForm<ProfileFormData>({
        name: auth.user.name,
        acronym: auth.user.acronym ?? '',
        affiliation_type: auth.user.affiliation_type === 'institutional' ? 'institutional' : 'college',
        department: auth.user.department ?? '',
        description: auth.user.description ?? '',
    });

    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<StudentSearchResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedStudent, setSelectedStudent] = useState<StudentSearchResult | null>(null);
    const [newPosition, setNewPosition] = useState('');
    const [newDuties, setNewDuties] = useState<string[]>([]);
    const [addErrors, setAddErrors] = useState<Record<string, string>>({});
    const [isAdding, setIsAdding] = useState(false);

    const [editingOfficer, setEditingOfficer] = useState<Officer | null>(null);
    const [editPosition, setEditPosition] = useState('');
    const [editDuties, setEditDuties] = useState<string[]>([]);
    const [isUpdating, setIsUpdating] = useState(false);

    useEffect(() => {
        if (!isAddDialogOpen) {
            return;
        }

        const query = searchQuery.trim();

        if (query.length < 2) {
            setSearchResults([]);
            setIsSearching(false);

            return;
        }

        const timer = window.setTimeout(async () => {
            setIsSearching(true);

            try {
                const response = await fetch(searchStudents.url({ query: { q: query } }), {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                });

                if (!response.ok) {
                    throw new Error('Search failed');
                }

                const payload = (await response.json()) as { data: StudentSearchResult[] };
                setSearchResults(payload.data);
            } catch {
                setSearchResults([]);
            } finally {
                setIsSearching(false);
            }
        }, 300);

        return () => window.clearTimeout(timer);
    }, [searchQuery, isAddDialogOpen]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        patch(update.url(), { preserveScroll: true });
    };

    const resetAddDialog = () => {
        setSearchQuery('');
        setSearchResults([]);
        setSelectedStudent(null);
        setNewPosition('');
        setNewDuties([]);
        setAddErrors({});
        setIsSearching(false);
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
                },
                onFinish: () => setIsAdding(false),
            },
        );
    };

    const [confirmRemoveOfficer, setConfirmRemoveOfficer] = useState<Officer | null>(null);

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

        router.patch(
            updateOfficer.url(editingOfficer.id),
            { position: editPosition, duties: editDuties },
            {
                preserveScroll: true,
                onSuccess: () => setEditingOfficer(null),
                onFinish: () => setIsUpdating(false),
            },
        );
    };

    const statCards = [
        { label: 'Total Events', value: String(stats.events), icon: Calendar, color: 'text-blue-500', bg: 'bg-blue-500/10' },
        { label: 'Participants', value: String(stats.participants), icon: Users, color: 'text-green-500', bg: 'bg-green-500/10' },
        { label: 'Officers', value: String(stats.officers), icon: UserCog, color: 'text-purple-500', bg: 'bg-purple-500/10' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Organization" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="relative group">
                    <div
                        className={`relative h-28 overflow-hidden rounded-3xl border border-primary/10 md:h-32 ${deptColors.iconBg}`}
                    >
                        <div className="absolute inset-0 bg-grid-white/5" />
                        <div className="absolute inset-0 bg-linear-to-r from-primary/20 via-transparent to-transparent" />
                    </div>
                    <div className="flex flex-col gap-4 px-4 pb-2 md:flex-row md:items-end md:gap-6 md:px-6 mt-4">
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
                        <div className="flex-1 pb-2 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-2xl md:text-3xl font-black tracking-tight">
                                    {data.name}
                                </h2>
                                <Badge variant="secondary" className={`${deptColors.className} border-current/20 flex items-center gap-1`}>
                                    <Building2 className="h-3 w-3" /> Organization
                                </Badge>
                            </div>
                            <div className="flex items-center gap-4 text-muted-foreground font-medium text-sm">
                                <span className="flex items-center gap-1"><Building2 className="h-4 w-4" /> {affiliationLabel}</span>
                                <span className="hidden md:flex items-center gap-1"><Hash className="h-4 w-4" /> {data.acronym || 'ORG'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {statCards.map((stat, i) => (
                        <Card key={i} className="border-border shadow-sm hover:shadow-md transition-shadow">
                            <CardContent className="p-6 flex items-center gap-4">
                                <div className={`p-3 rounded-2xl ${stat.bg}`}>
                                    <stat.icon className={`h-6 w-6 ${stat.color}`} />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{stat.label}</p>
                                    <p className="text-2xl font-black">{stat.value}</p>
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
                                    <FileText className="h-5 w-5 text-primary" /> Organization Details
                                </CardTitle>
                                <CardDescription>Update your organization's public information.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-8">
                                <div className="space-y-8">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="grid gap-2">
                                            <Label htmlFor="org_name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Organization Name</Label>
                                            <Input
                                                id="org_name"
                                                className="h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                                value={data.name}
                                                onChange={(e) => setData('name', e.target.value)}
                                                placeholder="Enter full organization name"
                                            />
                                            {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="acronym" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Acronym</Label>
                                            <Input
                                                id="acronym"
                                                className="h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                                value={data.acronym}
                                                onChange={(e) => setData('acronym', e.target.value)}
                                                placeholder="e.g. CCSC"
                                            />
                                            {errors.acronym && <p className="text-sm text-destructive">{errors.acronym}</p>}
                                        </div>
                                    </div>

                                    <OrganizationAffiliationFields
                                        affiliationType={data.affiliation_type}
                                        department={data.department}
                                        errors={{
                                            affiliation_type: errors.affiliation_type,
                                            department: errors.department,
                                        }}
                                        onAffiliationTypeChange={(value) => {
                                            setData('affiliation_type', value);
                                            if (value === 'institutional') {
                                                setData('department', '');
                                            }
                                        }}
                                        onDepartmentChange={(value) => setData('department', value)}
                                    />

                                    <div className="grid gap-2">
                                        <Label htmlFor="description" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Description</Label>
                                        <Textarea
                                            id="description"
                                            className="min-h-[120px] bg-muted/30 focus-visible:ring-primary shadow-xs resize-none"
                                            value={data.description}
                                            onChange={(e) => setData('description', e.target.value)}
                                            placeholder="Tell students about your organization..."
                                        />
                                        {errors.description && <p className="text-sm text-destructive">{errors.description}</p>}
                                    </div>

                                    <div className="pt-6 border-t flex flex-col md:flex-row items-center justify-between gap-4">
                                        <p className="text-xs text-muted-foreground max-w-sm">
                                            {recentlySuccessful ? 'Your changes have been saved.' : "Changes to your organization details will be reflected across all your published events."}
                                        </p>
                                        <Button type="submit" disabled={processing} className="w-full md:w-32 h-11 rounded-xl shadow-lg shadow-primary/20">
                                            {processing ? 'Saving...' : 'Save Changes'}
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </section>

                    <section className="scroll-mt-24">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <Card className="border-border shadow-sm overflow-hidden">
                                <CardHeader className="bg-muted/30 border-b py-4">
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <Info className="h-4 w-4 text-primary" /> About Organization
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-6 space-y-6">
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Official Name</p>
                                        <p className="font-semibold text-sm">{data.name}</p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Affiliation</p>
                                        <p className="font-semibold text-sm">{affiliationLabel}</p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Description Preview</p>
                                        <p className="text-sm text-muted-foreground leading-relaxed italic">
                                            "{data.description || 'No description provided yet.'}"
                                        </p>
                                    </div>

                                    <div className="pt-4 border-t flex items-center gap-2">
                                        <Globe className="h-4 w-4 text-muted-foreground" />
                                        <p className="text-[10px] text-muted-foreground leading-tight italic">
                                            This profile is visible to all students and faculty members.
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="border-border shadow-sm">
                                <CardHeader className="py-4">
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <MapPin className="h-4 w-4 text-primary" /> Location & Contact
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-6 pt-0 space-y-4">
                                    <div className="flex items-center gap-3 text-sm">
                                        <div className="p-2 bg-muted rounded-lg">
                                            <Mail className="h-4 w-4 text-muted-foreground" />
                                        </div>
                                        <span className="font-medium truncate">{auth.user.email}</span>
                                    </div>
                                    <div className="flex items-center gap-3 text-sm">
                                        <div className="p-2 bg-muted rounded-lg">
                                            <Building2 className="h-4 w-4 text-muted-foreground" />
                                        </div>
                                        <span className="font-medium">
                                            {data.affiliation_type === 'institutional'
                                                ? 'Campus-wide'
                                                : `${affiliationLabel} Office`}
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </section>
                </form>

                <section className="scroll-mt-24">
                    <Card className="border-border shadow-sm">
                        <CardHeader className="border-b py-4 flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Users className="h-5 w-5 text-primary" /> Organization Officers
                                </CardTitle>
                                <CardDescription>
                                    Link student accounts as officers, then choose which tools they can use from their student account.
                                </CardDescription>
                            </div>
                            <Dialog
                                open={isAddDialogOpen}
                                onOpenChange={(open) => {
                                    setIsAddDialogOpen(open);
                                    if (!open) {
                                        resetAddDialog();
                                    }
                                }}
                            >
                                <DialogTrigger asChild>
                                    <Button type="button" size="sm" className="rounded-xl gap-2">
                                        <UserPlus className="h-4 w-4" /> Add Officer
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="sm:max-w-[480px] rounded-2xl">
                                    <form onSubmit={handleAddOfficer}>
                                        <DialogHeader>
                                            <DialogTitle>Add Officer</DialogTitle>
                                            <DialogDescription>
                                                Search for a student by name, email, or student number, then set their position.
                                            </DialogDescription>
                                        </DialogHeader>
                                        <div className="grid gap-4 py-6">
                                            <div className="grid gap-2">
                                                <Label htmlFor="student-search" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                                    Search Students
                                                </Label>
                                                <div className="relative">
                                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                                    <Input
                                                        id="student-search"
                                                        value={searchQuery}
                                                        onChange={(e) => {
                                                            setSearchQuery(e.target.value);
                                                            setSelectedStudent(null);
                                                        }}
                                                        placeholder="Type at least 2 characters..."
                                                        className="h-11 pl-9 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                                    />
                                                    {isSearching && (
                                                        <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
                                                    )}
                                                </div>
                                                {addErrors.student_id && (
                                                    <p className="text-sm text-destructive">{addErrors.student_id}</p>
                                                )}
                                            </div>

                                            {selectedStudent ? (
                                                <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 p-3">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <Avatar className="h-9 w-9 rounded-lg border">
                                                            <AvatarImage src={selectedStudent.avatar ?? undefined} />
                                                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                                                {selectedStudent.name.substring(0, 1)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-bold truncate">{selectedStudent.name}</p>
                                                            <p className="text-xs text-muted-foreground truncate">{selectedStudent.email}</p>
                                                        </div>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => setSelectedStudent(null)}
                                                    >
                                                        Change
                                                    </Button>
                                                </div>
                                            ) : (
                                                searchQuery.trim().length >= 2 && (
                                                    <div className="max-h-48 overflow-y-auto rounded-xl border border-border divide-y">
                                                        {searchResults.length === 0 && !isSearching ? (
                                                            <p className="p-4 text-sm text-muted-foreground text-center">
                                                                No matching students found.
                                                            </p>
                                                        ) : (
                                                            searchResults.map((student) => (
                                                                <button
                                                                    key={student.id}
                                                                    type="button"
                                                                    className="w-full flex items-center gap-3 p-3 text-left hover:bg-muted/50 transition-colors"
                                                                    onClick={() => setSelectedStudent(student)}
                                                                >
                                                                    <Avatar className="h-9 w-9 rounded-lg border">
                                                                        <AvatarImage src={student.avatar ?? undefined} />
                                                                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                                                            {student.name.substring(0, 1)}
                                                                        </AvatarFallback>
                                                                    </Avatar>
                                                                    <div className="min-w-0">
                                                                        <p className="text-sm font-bold truncate">{student.name}</p>
                                                                        <p className="text-xs text-muted-foreground truncate">
                                                                            {student.email}
                                                                            {student.student_number ? ` · ${student.student_number}` : ''}
                                                                        </p>
                                                                    </div>
                                                                </button>
                                                            ))
                                                        )}
                                                    </div>
                                                )
                                            )}

                                            <div className="grid gap-2">
                                                <Label htmlFor="position" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                                    Position
                                                </Label>
                                                <Input
                                                    id="position"
                                                    value={newPosition}
                                                    onChange={(e) => setNewPosition(e.target.value)}
                                                    placeholder="e.g. President"
                                                    className="h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                                    required
                                                />
                                                {addErrors.position && (
                                                    <p className="text-sm text-destructive">{addErrors.position}</p>
                                                )}
                                            </div>
                                            <div className="grid gap-2">
                                                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                                    Assigned duties
                                                </Label>
                                                <div className="space-y-2 rounded-xl border p-3">
                                                    {duty_options.map((option) => (
                                                        <label key={option.id} className="flex items-start gap-2 text-sm">
                                                            <Checkbox
                                                                checked={newDuties.includes(option.id)}
                                                                onCheckedChange={() => setNewDuties(toggleDuty(newDuties, option.id))}
                                                            />
                                                            <span>{option.label}</span>
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                        <DialogFooter>
                                            <Button
                                                type="submit"
                                                disabled={isAdding || !selectedStudent}
                                                className="w-full h-11 rounded-xl shadow-lg shadow-primary/20"
                                            >
                                                {isAdding ? 'Adding...' : 'Add Officer'}
                                            </Button>
                                        </DialogFooter>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        </CardHeader>
                        <CardContent className="p-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {officers.map((officer) => (
                                    <div
                                        key={officer.id}
                                        className="flex items-center justify-between gap-2 p-3 rounded-xl border border-border/50 hover:bg-muted/30 transition-colors"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Avatar className="h-10 w-10 rounded-lg border">
                                                <AvatarImage src={officer.student.avatar ?? undefined} />
                                                <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                                    {officer.student.name.substring(0, 1)}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold leading-none truncate">{officer.student.name}</p>
                                                <p className="text-xs text-muted-foreground mt-1 truncate">{officer.position}</p>
                                                <p className="text-[11px] text-muted-foreground/80 truncate">{officer.student.email}</p>
                                                <p className="text-[11px] text-muted-foreground mt-1">
                                                    {(officer.duties?.length ?? 0) > 0
                                                        ? `${officer.duties.length} dut${officer.duties.length === 1 ? 'y' : 'ies'} assigned`
                                                        : 'No duties assigned'}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 rounded-lg"
                                                onClick={() => {
                                                    setEditingOfficer(officer);
                                                    setEditPosition(officer.position);
                                                    setEditDuties(officer.duties ?? []);
                                                }}
                                            >
                                                <Pencil className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg"
                                                onClick={() => handleRemoveOfficer(officer)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                                {officers.length === 0 && (
                                    <div className="col-span-full py-8 text-center border-2 border-dashed rounded-2xl border-border">
                                        <Users className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                                        <p className="text-sm text-muted-foreground font-medium">No officers added yet.</p>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </section>

                <Dialog
                    open={editingOfficer !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setEditingOfficer(null);
                        }
                    }}
                >
                    <DialogContent className="sm:max-w-[480px] rounded-2xl">
                        <form onSubmit={handleUpdatePosition}>
                            <DialogHeader>
                                <DialogTitle>Update officer</DialogTitle>
                                <DialogDescription>
                                    {editingOfficer
                                        ? `Change ${editingOfficer.student.name}'s position and assigned duties.`
                                        : 'Update officer position and duties.'}
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-6">
                                <div className="grid gap-2">
                                    <Label htmlFor="edit-position" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                        Position
                                    </Label>
                                    <Input
                                        id="edit-position"
                                        value={editPosition}
                                        onChange={(e) => setEditPosition(e.target.value)}
                                        className="h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                        required
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                        Assigned duties
                                    </Label>
                                    <div className="space-y-2 rounded-xl border p-3">
                                        {duty_options.map((option) => (
                                            <label key={option.id} className="flex items-start gap-2 text-sm">
                                                <Checkbox
                                                    checked={editDuties.includes(option.id)}
                                                    onCheckedChange={() => setEditDuties(toggleDuty(editDuties, option.id))}
                                                />
                                                <span>{option.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={isUpdating} className="w-full h-11 rounded-xl">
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
                                <Mail className="h-5 w-5 text-primary" /> Account Settings
                            </CardTitle>
                            <CardDescription>Manage your organization's credentials.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-8">
                            <div className="grid gap-6">
                                <div className="grid gap-2">
                                    <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Email Address</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        className="h-11 bg-muted/10 border-dashed cursor-not-allowed opacity-70 shadow-xs"
                                        defaultValue={auth.user.email}
                                        disabled
                                    />
                                    <p className="text-[10px] text-muted-foreground italic">Contact administrator to change your registered email.</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </section>
            </div>

            {/* Modal: Confirm Remove Officer */}
            <Dialog open={Boolean(confirmRemoveOfficer)} onOpenChange={(open) => !open && setConfirmRemoveOfficer(null)}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-2">
                            <AlertTriangle className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">Remove Officer?</DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Are you sure you want to remove{' '}
                            <span className="font-semibold text-foreground">{confirmRemoveOfficer?.student.name}</span> as an officer of this organization?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-center gap-2 mt-4">
                        <Button variant="outline" onClick={() => setConfirmRemoveOfficer(null)} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmRemoveOfficer} className="rounded-xl">
                            Remove Officer
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
