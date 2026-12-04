import { Transition } from '@headlessui/react';
import { Form, Head, Link, usePage } from '@inertiajs/react';
import { 
    User, 
    Mail, 
    GraduationCap, 
    BookOpen, 
    Calendar, 
    ShieldCheck, 
    Award,
    ChevronRight,
    Info,
    CheckCircle2
} from "lucide-react";
import { update } from '@/actions/App/Http/Controllers/Settings/ProfileController';
import AvatarUpload from '@/components/avatar-upload';
import DeleteUser from '@/components/delete-user';
import InputError from '@/components/input-error';
import { Badge } from "@/components/ui/badge";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDepartmentCatalog } from '@/hooks/use-academic-catalog';

import AppLayout from '@/layouts/app-layout';
import { store as avatarStore, destroy as avatarDestroy } from '@/routes/avatar';
import { edit } from '@/routes/profile';
import { send } from '@/routes/verification';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Account Settings',
        href: edit(),
    },
];

interface StudentStats {
    registered: number;
    attended: number;
    certificates: number;
}

export default function Profile({
    mustVerifyEmail,
    status,
    studentStats,
    avatarType,
}: {
    mustVerifyEmail: boolean;
    status?: string;
    studentStats?: StudentStats | null;
    avatarType?: string | null;
}) {
    const { getDepartmentLabel, getProgramLabel } = useDepartmentCatalog();
    const { auth } = usePage().props;
    const isStudent = auth.user.role === 'student';
    const isAdmin = auth.user.role === 'admin';
    const departmentLabel = getDepartmentLabel(auth.user.department);
    const stats = studentStats ?? { registered: 0, attended: 0, certificates: 0 };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Account Settings" />

            <h1 className="sr-only">Student Profile</h1>

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                {/* Profile Header Block */}
                <div className="relative group">
                    <div className="h-32 md:h-48 w-full bg-linear-to-r from-primary/20 via-primary/10 to-transparent rounded-3xl overflow-hidden border border-primary/10">
                        <div className="absolute inset-0 bg-grid-white/5" />
                    </div>
                    <div className="px-6 -mt-12 md:-mt-16 flex flex-col md:flex-row items-end gap-6 pb-2">
                        <div className="relative h-24 w-24 md:h-32 md:w-32">
                            <AvatarUpload
                                currentAvatar={auth.user.avatar ?? null}
                                fallback={auth.user.name.substring(0, 1)}
                                uploadUrl={avatarStore.url()}
                                deleteUrl={avatarDestroy.url()}
                                avatarType={avatarType}
                                className="h-full w-full rounded-2xl border-4 border-background shadow-2xl"
                            />
                        </div>
                        <div className="flex-1 pb-2 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-2xl md:text-3xl font-black tracking-tight">{auth.user.name}</h2>
                                <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 flex items-center gap-1">
                                    <ShieldCheck className="h-3 w-3" /> Student
                                </Badge>
                            </div>
                            <div className="flex items-center gap-4 text-muted-foreground font-medium text-sm">
                                <span className="flex items-center gap-1"><GraduationCap className="h-4 w-4" /> {getProgramLabel(auth.user.course) || departmentLabel}</span>
                                {auth.user.student_number && (
                                    <span className="hidden md:flex items-center gap-1"><Calendar className="h-4 w-4" /> {auth.user.student_number}</span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stats Grid */}
                {isStudent && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {[
                            { label: "Registered", value: stats.registered, icon: Calendar, color: "text-blue-500", bg: "bg-blue-500/10" },
                            { label: "Attended", value: stats.attended, icon: CheckCircle2, color: "text-green-500", bg: "bg-green-500/10" },
                            { label: "Certificates", value: stats.certificates, icon: Award, color: "text-purple-500", bg: "bg-purple-500/10" },
                        ].map((stat, i) => (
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
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column: Academic & Quick Links */}
                    {isStudent && (
                    <div className="space-y-8">
                        <Card className="border-border shadow-sm overflow-hidden">
                            <CardHeader className="bg-muted/30 border-b py-4">
                                <CardTitle className="text-sm flex items-center gap-2">
                                    <BookOpen className="h-4 w-4 text-primary" /> Academic Profile
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-6 space-y-6">
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Student Number</p>
                                    <p className="font-bold flex items-center justify-between">
                                        {auth.user.student_number || 'Not set'}
                                        <Badge variant="outline" className="text-[10px] h-5">Official</Badge>
                                    </p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Department</p>
                                    <p className="font-semibold text-sm">{departmentLabel}</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Course</p>
                                    <p className="font-semibold text-sm">{getProgramLabel(auth.user.course) || 'Not set'}</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Year Level &amp; Section</p>
                                    <p className="font-semibold text-sm">
                                        {[auth.user.year_level, auth.user.section].filter(Boolean).join(' - ') || 'Not set'}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        <Link href="/student/certificates">
                            <Card className="border-primary/20 bg-primary/5 shadow-sm hover:shadow-md transition-all group overflow-hidden relative">
                                <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:scale-110 transition-transform duration-500">
                                    <Award className="h-32 w-32" />
                                </div>
                                <CardContent className="p-6">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-primary rounded-xl shadow-lg shadow-primary/20">
                                            <Award className="h-6 w-6 text-primary-foreground" />
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="font-bold text-lg">My Certificates</h4>
                                            <p className="text-sm text-muted-foreground">View and download your earned event certificates.</p>
                                        </div>
                                        <ChevronRight className="h-5 w-5 text-primary" />
                                    </div>
                                </CardContent>
                            </Card>
                        </Link>
                    </div>
                    )}

                    {/* Right Column: Dynamic Form Fields */}
                    <div className="lg:col-span-2">
                        <Card className="border-border shadow-sm">
                            <CardHeader className="border-b py-4">
                                <CardTitle className="text-md flex items-center gap-2">
                                    <User className="h-5 w-5 text-primary" /> Account Settings
                                </CardTitle>
                                <CardDescription>Manage your basic account details and security.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-8">
                                <Form
                                    action={update.url()}
                                    method="patch"
                                    options={{
                                        preserveScroll: true,
                                    }}
                                    className="space-y-8"
                                >
                                    {({ processing, recentlySuccessful, errors }) => (
                                        <>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div className="grid gap-2">
                                                    <Label htmlFor="name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Display Name</Label>
                                                    <div className="relative">
                                                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                                        <Input
                                                            id="name"
                                                            className={isStudent ? "pl-9 h-11 bg-muted/10 border-dashed cursor-not-allowed opacity-70 shadow-xs" : "pl-9 h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"}
                                                            defaultValue={auth.user.name}
                                                            name="name"
                                                            required
                                                            maxLength={255}
                                                            readOnly={isStudent}
                                                            disabled={isStudent}
                                                            autoComplete="name"
                                                            placeholder="Enter your full name"
                                                        />
                                                    </div>
                                                    {!isStudent && <InputError className="mt-1" message={errors.name} />}
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Email Address</Label>
                                                    <div className="relative">
                                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                                        <Input
                                                            id="email"
                                                            type="email"
                                                            className="pl-9 h-11 bg-muted/10 border-dashed cursor-not-allowed opacity-70 shadow-xs"
                                                            defaultValue={auth.user.email}
                                                            name="email"
                                                            required
                                                            maxLength={255}
                                                            readOnly
                                                            disabled={isStudent}
                                                            autoComplete="username"
                                                            placeholder="Email address"
                                                        />
                                                    </div>
                                                    {!isStudent && <InputError className="mt-1" message={errors.email} />}
                                                    {isAdmin && <Link href="/admin/settings" className="text-xs font-medium text-primary underline">Change administrator email in General Settings</Link>}
                                                </div>
                                            </div>

                                            {mustVerifyEmail && auth.user.email_verified_at === null && (
                                                <div className="p-4 rounded-xl bg-yellow-500/5 border border-yellow-500/20 text-sm text-yellow-600 dark:text-yellow-500">
                                                    <p className="flex items-center gap-2">
                                                        <Info className="h-4 w-4" />
                                                        Your email address is unverified.
                                                        <Link
                                                            href={send()}
                                                            as="button"
                                                            className="font-bold underline underline-offset-4 decoration-yellow-500/30 hover:decoration-yellow-500 transition-all"
                                                        >
                                                            Resend verification email
                                                        </Link>
                                                    </p>
                                                    {status === 'verification-link-sent' && (
                                                        <div className="mt-2 font-bold flex items-center gap-1">
                                                            <CheckCircle2 className="h-3 w-3" /> A new link has been sent.
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            <div className="pt-6 border-t flex flex-col md:flex-row items-center justify-between gap-4">
                                                <p className="text-xs text-muted-foreground max-w-sm">
                                                    {isStudent
                                                        ? "Your name and institutional email are linked to your official student records and cannot be edited to avoid fake profiles. This name will appear on your event certificates and team rosters."
                                                        : "Ensure your information is up to date. This name will appear on your event certificates and team rosters."}
                                                </p>
                                                {!isStudent && (
                                                    <div className="flex items-center gap-4 w-full md:w-auto">
                                                        <Button
                                                            disabled={processing}
                                                            className="w-full md:w-32 h-11 rounded-xl shadow-lg shadow-primary/20"
                                                        >
                                                            Save Changes
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>

                                            <Transition
                                                show={recentlySuccessful}
                                                enter="transition ease-in-out"
                                                enterFrom="opacity-0"
                                                leave="transition ease-in-out transition-all"
                                                leaveTo="opacity-0"
                                            >
                                                <p className="text-sm font-bold text-green-600 flex items-center gap-1 justify-center md:justify-end">
                                                    <CheckCircle2 className="h-4 w-4" /> Changes saved successfully
                                                </p>
                                            </Transition>
                                        </>
                                    )}
                                </Form>
                                
                                {!isStudent && (
                                    <div className="mt-12 pt-8 border-t space-y-4">
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                            <div className="space-y-1">
                                                <h4 className="text-sm font-bold text-destructive flex items-center gap-2 uppercase tracking-tighter">
                                                    Danger Zone
                                                </h4>
                                                <p className="text-xs text-muted-foreground max-w-xs">
                                                    Deleting your account will permanently remove all your event history and earned points.
                                                </p>
                                            </div>
                                            <DeleteUser />
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
