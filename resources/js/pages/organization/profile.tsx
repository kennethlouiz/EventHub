import { Head, useForm, usePage } from '@inertiajs/react';
import {
    Building2,
    Mail,
    Info,
    Calendar,
    Users,
    Camera,
    ShieldCheck,
    Globe,
    MapPin,
    Hash,
    FileText,
    Trash2,
    UserPlus,
    UserCog,
} from 'lucide-react';
import { useState } from 'react';

import { update } from '@/actions/App/Http/Controllers/Organization/ProfileController';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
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
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getDepartmentColors, getDepartmentLabel } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'My Organization', href: '/organization/profile' },
];

interface Officer {
    name: string;
    role: string;
}

interface OrganizationProfileProps {
    stats: {
        events: number;
        participants: number;
    };
}

interface ProfileFormData {
    organization_name: string;
    acronym: string;
    description: string;
    officers: Officer[];
}

export default function OrganizationProfile({ stats }: OrganizationProfileProps) {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.user.department);
    const deptLabel = getDepartmentLabel(auth.user.department);

    const { data, setData, patch, processing, recentlySuccessful, errors } = useForm<ProfileFormData>({
        organization_name: auth.user.organization_name || auth.user.name,
        acronym: auth.user.acronym ?? '',
        description: auth.user.description ?? '',
        officers: auth.user.officers ?? [],
    });

    const [newOfficer, setNewOfficer] = useState<Officer>({ name: '', role: '' });
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        patch(update.url(), { preserveScroll: true });
    };

    const addOfficer = (e: React.FormEvent) => {
        e.preventDefault();
        if (newOfficer.name && newOfficer.role) {
            setData('officers', [...data.officers, { ...newOfficer }]);
            setNewOfficer({ name: '', role: '' });
            setIsDialogOpen(false);
        }
    };

    const removeOfficer = (index: number) => {
        setData('officers', data.officers.filter((_, i) => i !== index));
    };

    const statCards = [
        { label: 'Total Events', value: String(stats.events), icon: Calendar, color: 'text-blue-500', bg: 'bg-blue-500/10' },
        { label: 'Participants', value: String(stats.participants), icon: Users, color: 'text-green-500', bg: 'bg-green-500/10' },
        { label: 'Officers', value: String(data.officers.length), icon: UserCog, color: 'text-purple-500', bg: 'bg-purple-500/10' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Organization" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                {/* Header Section */}
                <div className="relative group">
                    <div className={`h-32 md:h-30 w-full rounded-3xl overflow-hidden border border-primary/10 relative ${deptColors.iconBg}`}>
                        <div className="absolute inset-0 bg-grid-white/5" />
                        <div className="absolute inset-0 bg-linear-to-r from-primary/20 via-transparent to-transparent" />
                    </div>
                    <div className="px-6 -mt-12 md:-mt-16 flex flex-col md:flex-row items-end gap-6 pb-2">
                        <div className="relative">
                            <Avatar className="h-24 w-24 md:h-32 md:w-32 border-4 border-background shadow-2xl rounded-2xl bg-background">
                                <AvatarImage src={auth.user.avatar} />
                                <AvatarFallback className={`${deptColors.className} text-3xl font-bold`}>
                                    {auth.user.organization_name?.substring(0, 1) || auth.user.name.substring(0, 1)}
                                </AvatarFallback>
                            </Avatar>
                            <Button size="icon" variant="secondary" className="absolute -bottom-2 -right-2 h-8 w-8 rounded-full shadow-lg border border-sidebar-border">
                                <Camera className="h-4 w-4" />
                            </Button>
                        </div>
                        <div className="flex-1 pb-2 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-2xl md:text-3xl font-black tracking-tight">
                                    {data.organization_name || auth.user.name}
                                </h2>
                                <Badge variant="secondary" className={`${deptColors.className} border-current/20 flex items-center gap-1`}>
                                    <ShieldCheck className="h-3 w-3" /> Verified Organization
                                </Badge>
                            </div>
                            <div className="flex items-center gap-4 text-muted-foreground font-medium text-sm">
                                <span className="flex items-center gap-1"><Building2 className="h-4 w-4" /> {deptLabel}</span>
                                <span className="hidden md:flex items-center gap-1"><Hash className="h-4 w-4" /> {data.acronym || 'ORG'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {statCards.map((stat, i) => (
                        <Card key={i} className="border-sidebar-border shadow-sm hover:shadow-md transition-shadow">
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
                    {/* Organization Details Section */}
                    <section className="scroll-mt-24">
                        <Card className="border-sidebar-border shadow-sm">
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
                                                value={data.organization_name}
                                                onChange={(e) => setData('organization_name', e.target.value)}
                                                placeholder="Enter full organization name"
                                            />
                                            {errors.organization_name && <p className="text-sm text-destructive">{errors.organization_name}</p>}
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

                    {/* About Section */}
                    <section className="scroll-mt-24">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <Card className="border-sidebar-border shadow-sm overflow-hidden">
                                <CardHeader className="bg-muted/30 border-b py-4">
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <Info className="h-4 w-4 text-primary" /> About Organization
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-6 space-y-6">
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Official Name</p>
                                        <p className="font-semibold text-sm">{data.organization_name || auth.user.name}</p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Department</p>
                                        <p className="font-semibold text-sm">{deptLabel}</p>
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

                            <Card className="border-sidebar-border shadow-sm">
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
                                        <span className="font-medium">{deptLabel} Office</span>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </section>

                    {/* Officers Section */}
                    <section className="scroll-mt-24">
                        <Card className="border-sidebar-border shadow-sm">
                            <CardHeader className="border-b py-4 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-md flex items-center gap-2">
                                        <Users className="h-5 w-5 text-primary" /> Organization Officers
                                    </CardTitle>
                                    <CardDescription>Manage your organization's leadership team. Remember to save changes.</CardDescription>
                                </div>
                                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                                    <DialogTrigger asChild>
                                        <Button type="button" size="sm" className="rounded-xl gap-2">
                                            <UserPlus className="h-4 w-4" /> Add Officer
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="sm:max-w-[425px] rounded-2xl">
                                        <form onSubmit={addOfficer}>
                                            <DialogHeader>
                                                <DialogTitle>Add New Officer</DialogTitle>
                                                <DialogDescription>Enter the details of the new organization officer.</DialogDescription>
                                            </DialogHeader>
                                            <div className="grid gap-4 py-6">
                                                <div className="grid gap-2">
                                                    <Label htmlFor="name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Full Name</Label>
                                                    <Input
                                                        id="name"
                                                        value={newOfficer.name}
                                                        onChange={(e) => setNewOfficer({ ...newOfficer, name: e.target.value })}
                                                        placeholder="e.g. John Doe"
                                                        className="h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                                        required
                                                    />
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="role" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Position / Role</Label>
                                                    <Input
                                                        id="role"
                                                        value={newOfficer.role}
                                                        onChange={(e) => setNewOfficer({ ...newOfficer, role: e.target.value })}
                                                        placeholder="e.g. Public Information Officer"
                                                        className="h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                                        required
                                                    />
                                                </div>
                                            </div>
                                            <DialogFooter>
                                                <Button type="submit" className="w-full h-11 rounded-xl shadow-lg shadow-primary/20">Add Officer</Button>
                                            </DialogFooter>
                                        </form>
                                    </DialogContent>
                                </Dialog>
                            </CardHeader>
                            <CardContent className="p-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {data.officers.map((officer, index) => (
                                        <div key={index} className="flex items-center justify-between p-3 rounded-xl border border-sidebar-border/50 hover:bg-muted/30 transition-colors">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-10 w-10 rounded-lg border">
                                                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                                        {officer.name.substring(0, 1)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div>
                                                    <p className="text-sm font-bold leading-none">{officer.name}</p>
                                                    <p className="text-xs text-muted-foreground mt-1">{officer.role}</p>
                                                </div>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg"
                                                onClick={() => removeOfficer(index)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    ))}
                                    {data.officers.length === 0 && (
                                        <div className="col-span-full py-8 text-center border-2 border-dashed rounded-2xl border-sidebar-border">
                                            <Users className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                                            <p className="text-sm text-muted-foreground font-medium">No officers added yet.</p>
                                        </div>
                                    )}
                                </div>
                                <div className="flex justify-end pt-6">
                                    <Button type="submit" disabled={processing} className="h-11 rounded-xl">
                                        {processing ? 'Saving...' : 'Save Officers'}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </section>

                    {/* Account Settings Section */}
                    <section className="scroll-mt-24 pb-12">
                        <Card className="border-sidebar-border shadow-sm">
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
                </form>
            </div>
        </AppLayout>
    );
}
