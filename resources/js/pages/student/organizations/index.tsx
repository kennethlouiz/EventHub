import { Head, Link } from '@inertiajs/react';
import { Building2, ChevronRight, Users } from 'lucide-react';

import { show } from '@/actions/App/Http/Controllers/Student/OrganizationController';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getDepartmentLabel } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'My Organization', href: '/student/organizations' },
];

interface OfficerOrganizationSummary {
    id: number;
    name: string;
    acronym: string | null;
    department: string | null;
    logo: string | null;
    position: string;
}

interface StudentOrganizationsIndexProps {
    organizations: OfficerOrganizationSummary[];
}

export default function StudentOrganizationsIndex({ organizations }: StudentOrganizationsIndexProps) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Organization" />

            <div className="p-4 md:p-8 space-y-6 max-w-4xl mx-auto w-full">
                <div>
                    <h1 className="text-2xl font-black tracking-tight">My Organization</h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Organizations where you serve as an officer.
                    </p>
                </div>

                {organizations.length === 0 ? (
                    <Card className="border-dashed">
                        <CardContent className="py-12 text-center">
                            <Building2 className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                            <p className="text-sm font-medium text-muted-foreground">
                                You are not listed as an officer of any organization yet.
                            </p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-4">
                        {organizations.map((organization) => (
                            <Link
                                key={organization.id}
                                href={show.url(organization.id)}
                                className="block group"
                            >
                                <Card className="border-sidebar-border shadow-sm transition-shadow group-hover:shadow-md">
                                    <CardContent className="p-5 flex items-center gap-4">
                                        <Avatar className="h-14 w-14 rounded-xl border">
                                            <AvatarImage src={organization.logo ?? undefined} />
                                            <AvatarFallback className="rounded-xl bg-primary/10 text-primary font-bold">
                                                {(organization.acronym || organization.name).substring(0, 2)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h2 className="font-bold truncate">{organization.name}</h2>
                                                {organization.acronym && (
                                                    <Badge variant="secondary">{organization.acronym}</Badge>
                                                )}
                                            </div>
                                            <p className="text-sm text-muted-foreground mt-1">
                                                {getDepartmentLabel(organization.department)} · Your position:{' '}
                                                <span className="font-medium text-foreground">{organization.position}</span>
                                            </p>
                                        </div>
                                        <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                                    </CardContent>
                                </Card>
                            </Link>
                        ))}
                    </div>
                )}

                {organizations.length > 0 && (
                    <Card className="border-sidebar-border bg-muted/20">
                        <CardHeader className="py-4">
                            <CardTitle className="text-sm flex items-center gap-2">
                                <Users className="h-4 w-4 text-primary" /> Officer access
                            </CardTitle>
                            <CardDescription>
                                This area is view-only for now. Event and tournament tools remain on the organization account.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
