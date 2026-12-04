import { Head, Link, usePage } from '@inertiajs/react';
import { Building2, ChevronRight, ShieldCheck, Users } from 'lucide-react';

import {
    index as organizationsIndex,
    show,
} from '@/actions/App/Http/Controllers/Student/OrganizationController';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { useDepartmentCatalog } from '@/hooks/use-academic-catalog';

import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'My Organization', href: organizationsIndex() },
];

interface OfficerOrganizationSummary {
    id: number;
    name: string;
    acronym: string | null;
    department: string | null;
    affiliation_type?: 'college' | 'institutional' | null;
    logo: string | null;
    position: string;
    duties?: string[];
}

interface StudentOrganizationsIndexProps {
    organizations: OfficerOrganizationSummary[];
}

export default function StudentOrganizationsIndex({
    organizations,
}: StudentOrganizationsIndexProps) {
    const { getOrganizationAffiliationLabel } = useDepartmentCatalog();
    const { auth } = usePage().props;
    const dutyLabels = Object.fromEntries(
        (auth.duty_options ?? []).map((option) => [option.id, option.label]),
    );
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Organization" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="space-y-2 border-b border-border pb-8">
                    <h1 className="text-3xl font-bold tracking-tight">
                        My Organization
                    </h1>
                    <p className="text-muted-foreground">
                        Organizations where you serve as an officer.
                    </p>
                </div>

                {organizations.length === 0 ? (
                    <Card className="border-dashed border-border">
                        <CardContent className="flex flex-col items-center py-14 text-center">
                            <div className="mb-4 rounded-full bg-muted p-4">
                                <Building2 className="h-8 w-8 text-muted-foreground" />
                            </div>
                            <p className="font-medium">
                                You are not listed as an officer of any
                                organization yet.
                            </p>
                            <p className="mt-1 max-w-md text-sm text-muted-foreground">
                                Once an organization adds you as an officer, its
                                workspace and assigned duties will appear here.
                            </p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-6">
                        {organizations.map((organization) => (
                            <Link
                                key={organization.id}
                                href={show.url(organization.id)}
                                className="group block"
                            >
                                <Card className="h-full border-border shadow-sm transition-all group-hover:-translate-y-0.5 group-hover:shadow-md">
                                    <CardContent className="flex h-full items-start gap-4 p-5 sm:items-center">
                                        <Avatar className="h-14 w-14 shrink-0 rounded-xl border border-border">
                                            <AvatarImage
                                                src={
                                                    organization.logo ??
                                                    undefined
                                                }
                                            />
                                            <AvatarFallback className="rounded-xl bg-primary/10 font-bold text-primary">
                                                {(
                                                    organization.acronym ||
                                                    organization.name
                                                ).substring(0, 2)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h2 className="truncate font-bold">
                                                    {organization.name}
                                                </h2>
                                                {organization.acronym && (
                                                    <Badge variant="secondary">
                                                        {organization.acronym}
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                {getOrganizationAffiliationLabel(
                                                    organization.affiliation_type,
                                                    organization.department,
                                                )}{' '}
                                                · Your position:{' '}
                                                <span className="font-medium text-foreground">
                                                    {organization.position}
                                                </span>
                                            </p>
                                            {(organization.duties?.length ??
                                                0) > 0 && (
                                                <div className="mt-3 flex flex-wrap gap-1.5">
                                                    {organization.duties
                                                        ?.slice(0, 3)
                                                        .map((duty) => (
                                                            <Badge
                                                                key={duty}
                                                                variant="outline"
                                                                className="font-normal"
                                                            >
                                                                {dutyLabels[
                                                                    duty
                                                                ] ?? duty}
                                                            </Badge>
                                                        ))}
                                                    {(organization.duties
                                                        ?.length ?? 0) > 3 && (
                                                        <Badge
                                                            variant="outline"
                                                            className="font-normal"
                                                        >
                                                            +
                                                            {(organization
                                                                .duties
                                                                ?.length ?? 0) -
                                                                3}
                                                        </Badge>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <ChevronRight className="ml-auto h-5 w-5 shrink-0 self-center text-muted-foreground transition-colors group-hover:text-foreground" />
                                    </CardContent>
                                </Card>
                            </Link>
                        ))}
                    </div>
                )}

                {organizations.length > 0 && (
                    <Card className="border-border bg-muted/20">
                        <CardHeader className="pb-2">
                            <CardTitle className="flex items-center gap-2 text-sm">
                                <ShieldCheck className="h-4 w-4 text-primary" />
                                Officer access
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <CardDescription className="flex items-start gap-2">
                                <Users className="mt-0.5 h-4 w-4 shrink-0" />
                                Open an organization to use the tools assigned
                                to you. The organization account still manages
                                officers and profile settings.
                            </CardDescription>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
