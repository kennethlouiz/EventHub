import { Head, router } from '@inertiajs/react';
import { Building2, Clock, LogOut, RefreshCw, XCircle, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useDepartmentCatalog } from '@/hooks/use-academic-catalog';

import { clearEventDraftSession } from '@/lib/event-drafts';

interface PendingApprovalProps {
    organization: {
        name: string;
        acronym: string | null;
        email: string;
        status: string;
        department?: string | null;
        affiliation_type?: string | null;
        created_at?: string;
    };
}

export default function PendingApproval({ organization }: PendingApprovalProps) {
    const { getOrganizationAffiliationLabel } = useDepartmentCatalog();
    const [isRefreshing, setIsRefreshing] = useState(false);
    const isRejected = organization.status === 'rejected';

    const handleCheckStatus = () => {
        setIsRefreshing(true);
        router.visit('/dashboard', {
            preserveScroll: true,
            onFinish: () => setIsRefreshing(false),
        });
    };

    const handleLogout = () => {
        clearEventDraftSession();
        try {
            sessionStorage.clear();
            localStorage.setItem('eventhub_session_logged_out', String(Date.now()));
            router.clearHistory();
        } catch {
            // Ignore storage errors
        }
        router.post('/logout', {}, { replace: true });
    };

    return (
        <div className="min-h-screen bg-muted/40 flex flex-col items-center justify-center p-4">
            <Head title={isRejected ? 'Application Rejected' : 'Pending Approval'} />

            <div className="w-full max-w-lg space-y-6">
                {/* Logo & Header */}
                <div className="text-center space-y-2">
                    <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm mb-2">
                        <Building2 className="h-7 w-7" />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">
                        CSPC EventHub
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Campus Student Organization Portal
                    </p>
                </div>

                <Card className="border-border shadow-lg">
                    <CardHeader className="text-center pb-4">
                        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            {isRejected ? (
                                <XCircle className="h-6 w-6 text-destructive" />
                            ) : (
                                <Clock className="h-6 w-6 animate-pulse" />
                            )}
                        </div>

                        <div className="flex justify-center mb-2">
                            <Badge
                                variant={isRejected ? 'destructive' : 'outline'}
                                className={isRejected ? '' : 'border-amber-500/30 bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 font-semibold px-3 py-1'}
                            >
                                {isRejected ? 'Application Rejected' : 'Pending Administrative Review'}
                            </Badge>
                        </div>

                        <CardTitle className="text-xl">
                            {isRejected ? 'Organization Not Approved' : 'Application Under Review'}
                        </CardTitle>
                        <CardDescription className="text-sm mt-1.5">
                            {isRejected
                                ? 'Your organization registration request was reviewed and declined by the Campus Administrator.'
                                : 'Your organization has been registered and verified. An Administrator will review and approve your application shortly.'}
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-4 text-sm">
                        <div className="rounded-xl border border-border bg-muted/50 p-4 space-y-2.5">
                            <div className="flex justify-between items-center text-xs text-muted-foreground">
                                <span>Organization Name</span>
                                <span className="font-semibold text-foreground">{organization.name}</span>
                            </div>
                            {organization.acronym && (
                                <div className="flex justify-between items-center text-xs text-muted-foreground">
                                    <span>Acronym</span>
                                    <span className="font-medium text-foreground">{organization.acronym}</span>
                                </div>
                            )}
                            <div className="flex justify-between items-center text-xs text-muted-foreground">
                                <span>Email Address</span>
                                <span className="font-medium text-foreground">{organization.email}</span>
                            </div>
                            <div className="flex justify-between items-center text-xs text-muted-foreground">
                                <span>Affiliation</span>
                                <span className="font-medium text-foreground">
                                    {getOrganizationAffiliationLabel(
                                        organization.affiliation_type,
                                        organization.department,
                                    )}
                                </span>
                            </div>
                        </div>

                        {!isRejected ? (
                            <div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-3.5 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2.5">
                                <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
                                <div>
                                    <p className="font-medium">Governance & Security Policy</p>
                                    <p className="mt-0.5 text-blue-700/90 dark:text-blue-400">
                                        To prevent unauthorized event publishing, only officially recognized CSPC organizations may manage campus activities. You will gain dashboard access as soon as an Admin approves your account.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3.5 text-xs text-destructive flex items-start gap-2.5">
                                <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
                                <p>
                                    If you believe this is a mistake or need further accreditation assistance, please contact the Office of Student Affairs & Services (OSAS).
                                </p>
                            </div>
                        )}
                    </CardContent>

                    <CardFooter className="flex flex-col sm:flex-row gap-3 pt-2">
                        {!isRejected && (
                            <Button
                                onClick={handleCheckStatus}
                                disabled={isRefreshing}
                                className="w-full sm:flex-1 gap-2"
                            >
                                <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                                {isRefreshing ? 'Checking...' : 'Check Approval Status'}
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            onClick={handleLogout}
                            className="w-full sm:w-auto gap-2"
                        >
                            <LogOut className="h-4 w-4" />
                            Log out
                        </Button>
                    </CardFooter>
                </Card>

                <p className="text-center text-xs text-muted-foreground">
                    CSPC EventHub &copy; {new Date().getFullYear()} Camarines Sur Polytechnic Colleges
                </p>
            </div>
        </div>
    );
}
