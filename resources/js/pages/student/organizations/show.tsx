import { Head, Link } from '@inertiajs/react';
import { Building2, Users } from 'lucide-react';

import { index as organizationsIndex } from '@/actions/App/Http/Controllers/Student/OrganizationController';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getDepartmentLabel } from '@/config/department-colors';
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
    description: string | null;
    logo: string | null;
}

interface StudentOrganizationShowProps {
    organization: OrganizationDetail;
    my_position: string;
    officers: Officer[];
}

export default function StudentOrganizationShow({
    organization,
    my_position,
    officers,
}: StudentOrganizationShowProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Student', href: '/student/dashboard' },
        { title: 'My Organization', href: organizationsIndex.url() },
        { title: organization.acronym || organization.name, href: '#' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={organization.name} />

            <div className="p-4 md:p-8 space-y-8 max-w-4xl mx-auto w-full">
                <div className="flex flex-col sm:flex-row sm:items-end gap-5">
                    <Avatar className="h-20 w-20 rounded-2xl border shadow-sm">
                        <AvatarImage src={organization.logo ?? undefined} />
                        <AvatarFallback className="rounded-2xl bg-primary/10 text-primary text-2xl font-bold">
                            {(organization.acronym || organization.name).substring(0, 2)}
                        </AvatarFallback>
                    </Avatar>
                    <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl md:text-3xl font-black tracking-tight">{organization.name}</h1>
                            {organization.acronym && (
                                <Badge variant="secondary">{organization.acronym}</Badge>
                            )}
                        </div>
                        <p className="text-sm text-muted-foreground flex items-center gap-2">
                            <Building2 className="h-4 w-4" />
                            {getDepartmentLabel(organization.department)}
                        </p>
                        <p className="text-sm">
                            Your position:{' '}
                            <span className="font-semibold">{my_position}</span>
                        </p>
                    </div>
                    <Link
                        href={organizationsIndex.url()}
                        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                        ← All organizations
                    </Link>
                </div>

                <Card className="border-sidebar-border shadow-sm">
                    <CardHeader className="border-b py-4">
                        <CardTitle className="text-md">About</CardTitle>
                        <CardDescription>Organization summary</CardDescription>
                    </CardHeader>
                    <CardContent className="p-6">
                        <p className="text-sm leading-relaxed text-muted-foreground">
                            {organization.description || 'No description provided yet.'}
                        </p>
                    </CardContent>
                </Card>

                <Card className="border-sidebar-border shadow-sm">
                    <CardHeader className="border-b py-4">
                        <CardTitle className="text-md flex items-center gap-2">
                            <Users className="h-5 w-5 text-primary" /> Officer Roster
                        </CardTitle>
                        <CardDescription>Students linked as officers of this organization.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {officers.map((officer) => (
                                <div
                                    key={officer.id}
                                    className="flex items-center gap-3 p-3 rounded-xl border border-sidebar-border/50"
                                >
                                    <Avatar className="h-10 w-10 rounded-lg border">
                                        <AvatarImage src={officer.student.avatar ?? undefined} />
                                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                            {officer.student.name.substring(0, 1)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold truncate">{officer.student.name}</p>
                                        <p className="text-xs text-muted-foreground">{officer.position}</p>
                                    </div>
                                </div>
                            ))}
                            {officers.length === 0 && (
                                <p className="col-span-full text-sm text-muted-foreground text-center py-6">
                                    No officers listed.
                                </p>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
