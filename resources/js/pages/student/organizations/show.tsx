import { Head, Link, router } from '@inertiajs/react';
import {
    Award,
    BriefcaseBusiness,
    Building2,
    CalendarPlus,
    ClipboardCheck,
    MapPin,
    QrCode,
    Trophy,
    UserCheck,
    Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import {
    enterWorkspace,
    index as organizationsIndex,
} from '@/actions/App/Http/Controllers/Student/OrganizationController';
import { DashboardCard } from '@/components/dashboard-card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { getDepartmentColors } from '@/config/department-colors';
import { useDepartmentCatalog } from '@/hooks/use-academic-catalog';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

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
    student: OfficerStudent;
}

interface OrganizationDetail {
    id: number;
    name: string;
    acronym: string | null;
    department: string | null;
    affiliation_type?: 'college' | 'institutional' | null;
    description: string | null;
    office_location?: string | null;
    logo: string | null;
}

interface DutyOption {
    id: string;
    label: string;
}

interface StudentOrganizationShowProps {
    organization: OrganizationDetail;
    my_position: string;
    my_duties: string[];
    duty_options: DutyOption[];
    officers: Officer[];
}

const DUTY_ICONS: Record<string, LucideIcon> = {
    events: CalendarPlus,
    participants: UserCheck,
    attendance: QrCode,
    evaluations: ClipboardCheck,
    certificates: Award,
    sports: Trophy,
};

export default function StudentOrganizationShow({
    organization,
    my_position,
    my_duties,
    duty_options,
    officers,
}: StudentOrganizationShowProps) {
    const { getOrganizationAffiliationLabel } = useDepartmentCatalog();
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'My Organization', href: organizationsIndex.url() },
        { title: organization.acronym || organization.name, href: '#' },
    ];

    const assignedDuties = duty_options.filter((option) =>
        my_duties.includes(option.id),
    );
    const deptColors = getDepartmentColors(organization.department);

    const openDuty = (duty?: string) => {
        router.post(enterWorkspace.url(organization.id), duty ? { duty } : {});
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={organization.name} />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <section className="relative">
                    <div
                        className={`relative h-28 overflow-hidden rounded-3xl border border-primary/10 md:h-32 ${deptColors.iconBg} ${deptColors.darkIconBg}`}
                    >
                        <div className="absolute inset-0 bg-linear-to-r from-primary/20 via-primary/5 to-transparent" />
                    </div>
                    <div className="mt-4 flex flex-col gap-4 px-4 pb-2 md:flex-row md:items-end md:gap-6 md:px-6">
                        <Avatar className="h-20 w-20 shrink-0 rounded-2xl border-4 border-background bg-background shadow-lg md:h-24 md:w-24">
                            <AvatarImage src={organization.logo ?? undefined} />
                            <AvatarFallback
                                className={`rounded-2xl text-2xl font-bold ${deptColors.className}`}
                            >
                                {(
                                    organization.acronym || organization.name
                                ).substring(0, 2)}
                            </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-2xl font-bold tracking-tight break-words md:text-3xl">
                                    {organization.name}
                                </h1>
                                {organization.acronym && (
                                    <Badge variant="secondary">
                                        {organization.acronym}
                                    </Badge>
                                )}
                            </div>
                            <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Building2 className="h-4 w-4 shrink-0" />
                                {getOrganizationAffiliationLabel(
                                    organization.affiliation_type,
                                    organization.department,
                                )}
                            </p>
                            {organization.office_location && (
                                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <MapPin className="h-4 w-4 shrink-0 text-primary" />
                                    <span>{organization.office_location}</span>
                                </p>
                            )}
                            <p className="text-sm">
                                Your position:{' '}
                                <span className="font-semibold">
                                    {my_position}
                                </span>
                            </p>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            asChild
                            className="self-start md:self-auto"
                        >
                            <Link href={organizationsIndex.url()}>
                                ← All organizations
                            </Link>
                        </Button>
                    </div>
                </section>

                <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <DashboardCard
                        title="Assigned tools"
                        value={assignedDuties.length}
                        description="Available in your student account"
                        icon={BriefcaseBusiness}
                        iconClassName="bg-primary/10 text-primary"
                        className="border-border"
                    />
                    <DashboardCard
                        title="Officers"
                        value={officers.length}
                        description="Students in the roster"
                        icon={Users}
                        iconClassName="bg-primary/10 text-primary"
                        className="border-border"
                    />
                    <DashboardCard
                        title="Your role"
                        value={my_position}
                        description="Organization position"
                        icon={Building2}
                        iconClassName="bg-primary/10 text-primary"
                        className="border-border"
                    />
                </section>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
                    <div className="space-y-6 lg:col-span-8">
                        <Card className="border-border shadow-sm">
                            <CardHeader className="border-b border-border">
                                <CardTitle className="text-base">
                                    Assigned duties
                                </CardTitle>
                                <CardDescription>
                                    Open an assigned tool to work for this
                                    organization. Your name is recorded on
                                    changes you make.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-6">
                                <div className="mb-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
                                    <p className="text-sm font-semibold">
                                        Overview is always included
                                    </p>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Browse your organization’s events and
                                        view their details.
                                    </p>
                                    <Button
                                        type="button"
                                        className="mt-3"
                                        onClick={() => openDuty()}
                                    >
                                        Open workspace
                                    </Button>
                                </div>
                                {assignedDuties.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center">
                                        <BriefcaseBusiness className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
                                        <p className="font-medium">
                                            No tools assigned yet
                                        </p>
                                        <p className="mt-1 text-sm text-muted-foreground">
                                            Use Open workspace above to browse
                                            events and view Overview.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        {assignedDuties.map((duty) => {
                                            const Icon =
                                                DUTY_ICONS[duty.id] ??
                                                CalendarPlus;

                                            return (
                                                <Button
                                                    key={duty.id}
                                                    type="button"
                                                    variant="outline"
                                                    className="h-auto justify-start gap-3 border-border bg-muted/20 px-4 py-4 hover:bg-muted/50"
                                                    onClick={() =>
                                                        openDuty(duty.id)
                                                    }
                                                >
                                                    <span className="rounded-xl bg-primary/10 p-2 text-primary">
                                                        <Icon className="h-5 w-5" />
                                                    </span>
                                                    <span className="text-left font-medium">
                                                        {duty.label}
                                                    </span>
                                                </Button>
                                            );
                                        })}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="border-border shadow-sm">
                            <CardHeader className="border-b border-border">
                                <CardTitle className="text-base">
                                    About
                                </CardTitle>
                                <CardDescription>
                                    Organization summary
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-6">
                                <p className="text-sm leading-relaxed text-muted-foreground">
                                    {organization.description ||
                                        'No description provided yet.'}
                                </p>
                            </CardContent>
                        </Card>
                    </div>

                    <Card className="h-fit border-border shadow-sm lg:sticky lg:top-6 lg:col-span-4">
                        <CardHeader className="border-b border-border">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Users className="h-5 w-5 text-primary" />
                                Officer roster
                            </CardTitle>
                            <CardDescription>
                                Students linked to this organization.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 p-4">
                            {officers.map((officer) => (
                                <div
                                    key={officer.id}
                                    className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3"
                                >
                                    <Avatar className="h-10 w-10 shrink-0 rounded-lg border border-border">
                                        <AvatarImage
                                            src={
                                                officer.student.avatar ??
                                                undefined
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
                                        <p className="truncate text-sm font-bold">
                                            {officer.student.name}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {officer.position}
                                        </p>
                                    </div>
                                </div>
                            ))}
                            {officers.length === 0 && (
                                <p className="py-6 text-center text-sm text-muted-foreground">
                                    No officers listed.
                                </p>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
