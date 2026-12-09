import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    CalendarDays,
    CheckCircle2,
    Download,
    ExternalLink,
    FileText,
    MapPin,
    RotateCcw,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import type { ComponentType } from 'react';

import {
    index as verificationIndex,
    proposal,
    show,
    decide,
} from '@/actions/App/Http/Controllers/Admin/EventVerificationController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import { formatEventScheduleDetails } from '@/lib/event-datetime';
import type { BreadcrumbItem, EventResource } from '@/types';

type Decision = 'verified' | 'returned' | 'rejected';

interface Review {
    id: number;
    action: string;
    remarks: string | null;
    actor_name: string;
    created_at: string | null;
}

interface Props {
    event: { data: EventResource };
    reviews: Review[];
}

interface DecisionOption {
    label: string;
    confirmLabel: string;
    summary: string;
    outcomes: string[];
    remarksRequired: boolean;
    icon: ComponentType<{ className?: string }>;
    variant: 'default' | 'outline' | 'destructive';
}

const DECISIONS: Record<Decision, DecisionOption> = {
    verified: {
        label: 'Verify and publish',
        confirmLabel: 'Verify and publish',
        summary:
            'The event goes live for students immediately. The organization is emailed.',
        outcomes: [
            'The event is marked Verified and its status becomes Published.',
            'Students can see it and register right away.',
            'The venue is booked for the event schedule. A venue conflict blocks publishing.',
            'The organization is emailed the decision and your remarks, if any.',
        ],
        remarksRequired: false,
        icon: CheckCircle2,
        variant: 'default',
    },
    returned: {
        label: 'Return for revision',
        confirmLabel: 'Return for revision',
        summary:
            'The event stays a draft. The organization is emailed your remarks and can fix and resubmit. Remarks required.',
        outcomes: [
            'The event stays a Draft and is not visible to students.',
            'The organization receives your remarks by email.',
            'They can update the proposal or event details and submit again.',
        ],
        remarksRequired: true,
        icon: RotateCcw,
        variant: 'outline',
    },
    rejected: {
        label: 'Reject',
        confirmLabel: 'Reject proposal',
        summary:
            'The event stays a draft and the proposal is declined. The organization is emailed your remarks and can resubmit later. Remarks required.',
        outcomes: [
            'The proposal is marked Rejected and the event stays a Draft.',
            'The organization receives your remarks by email.',
            'They can upload a new proposal and resubmit later.',
        ],
        remarksRequired: true,
        icon: XCircle,
        variant: 'destructive',
    },
};

const ACTION_LABELS: Record<string, string> = {
    submitted: 'Submitted for verification',
    verified: 'Verified and published',
    returned: 'Returned for revision',
    rejected: 'Rejected',
};

function formatReviewDate(iso: string | null): string {
    if (!iso) {
        return '';
    }

    const date = new Date(iso);

    if (Number.isNaN(date.getTime())) {
        return '';
    }

    return date.toLocaleString('en-US', {
        timeZone: 'Asia/Manila',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

/**
 * Review a private proposal and submit a decision for a pending event.
 *
 * Remarks accompany return/reject decisions. The server rechecks pending state
 * and venue availability; a displayed proposal/review is not a reservation.
 */
export default function EventVerificationShow({ event, reviews }: Props) {
    const current = event.data;
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Admin', href: '/admin/dashboard' },
        { title: 'Pending events', href: verificationIndex.url() },
        { title: current.title, href: show.url(current.id) },
    ];
    const [decision, setDecision] = useState<Decision | null>(null);
    const form = useForm({ action: 'verified', remarks: '' });
    const pending = current.verification_status === 'pending';
    const option = decision ? DECISIONS[decision] : null;
    const previewUrl = proposal.url(current.id, { query: { inline: 1 } });
    const scheduleLines = formatEventScheduleDetails(current);

    const openDecision = (next: Decision) => {
        form.setData('remarks', '');
        form.clearErrors();
        setDecision(next);
    };

    const submit = () => {
        if (!decision) {
            return;
        }

        form.transform((data) => ({ ...data, action: decision }));
        form.post(decide.url(current.id), {
            preserveScroll: true,
            onSuccess: () => setDecision(null),
        });
    };

    const remarksMissing =
        option?.remarksRequired === true && form.data.remarks.trim() === '';
    const blockingError =
        form.errors.venue ?? form.errors.action ?? form.errors.event;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Review ${current.title}`} />
            <div className="mx-auto w-full max-w-7xl space-y-4 p-4 md:p-8">
                <Button variant="ghost" size="sm" asChild className="-ml-2">
                    <Link href={verificationIndex.url()}>
                        <ArrowLeft className="mr-1 h-4 w-4" />
                        Back to Campus Events
                    </Link>
                </Button>

                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
                    <div className="min-w-0 space-y-4">
                        <Card>
                            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <FileText className="h-4 w-4 text-primary" />
                                    Uploaded proposal
                                </CardTitle>
                                {current.has_proposal && (
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            asChild
                                        >
                                            <a
                                                href={previewUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                <ExternalLink className="mr-1 h-4 w-4" />
                                                Open in new tab
                                            </a>
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            asChild
                                        >
                                            <a href={proposal.url(current.id)}>
                                                <Download className="mr-1 h-4 w-4" />
                                                Download
                                            </a>
                                        </Button>
                                    </div>
                                )}
                            </CardHeader>
                            <CardContent>
                                {current.has_proposal ? (
                                    <iframe
                                        src={previewUrl}
                                        title={`Proposal for ${current.title}`}
                                        className="h-[55dvh] w-full rounded-lg border border-border bg-muted/30 lg:h-[70dvh]"
                                    />
                                ) : (
                                    <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                                        <FileText className="h-6 w-6" />
                                        No proposal PDF was uploaded for this
                                        event.
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    History
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {reviews.length === 0 && (
                                    <p className="text-sm text-muted-foreground">
                                        No decisions yet.
                                    </p>
                                )}
                                {reviews.map((review) => (
                                    <div
                                        key={review.id}
                                        className="rounded-lg border border-border p-3 text-sm"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-1">
                                            <p className="font-medium">
                                                {ACTION_LABELS[review.action] ??
                                                    review.action}
                                            </p>
                                            <span className="text-xs text-muted-foreground">
                                                {formatReviewDate(
                                                    review.created_at,
                                                )}
                                            </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {review.actor_name}
                                        </p>
                                        {review.remarks && (
                                            <p className="mt-2 whitespace-pre-wrap text-foreground">
                                                {review.remarks}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </div>

                    <div className="min-w-0 space-y-4 lg:sticky lg:top-4">
                        <Card>
                            <CardHeader className="space-y-3">
                                <div className="flex items-start justify-between gap-3">
                                    <CardTitle className="text-lg leading-snug">
                                        {current.title}
                                    </CardTitle>
                                    <Badge
                                        variant="outline"
                                        className="shrink-0 capitalize"
                                    >
                                        {(
                                            current.verification_status ??
                                            'not_submitted'
                                        ).replaceAll('_', ' ')}
                                    </Badge>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                <div className="flex items-start gap-2">
                                    <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                    <span>
                                        {current.organization?.name ??
                                            'Organization'}
                                    </span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                    <span>{current.venue ?? 'Venue not set'}</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                    <div className="space-y-0.5">
                                        {scheduleLines.map((line) => (
                                            <p key={line}>{line}</p>
                                        ))}
                                    </div>
                                </div>
                                {current.description && (
                                    <p className="whitespace-pre-wrap border-t border-border pt-3 text-muted-foreground">
                                        {current.description}
                                    </p>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Your decision
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {pending ? (
                                    (Object.keys(DECISIONS) as Decision[]).map(
                                        (key) => {
                                            const item = DECISIONS[key];
                                            const Icon = item.icon;

                                            return (
                                                <div
                                                    key={key}
                                                    className="space-y-2 rounded-lg border border-border p-3"
                                                >
                                                    <Button
                                                        variant={item.variant}
                                                        className="w-full justify-start"
                                                        disabled={
                                                            form.processing
                                                        }
                                                        onClick={() =>
                                                            openDecision(key)
                                                        }
                                                    >
                                                        <Icon className="mr-2 h-4 w-4" />
                                                        {item.label}
                                                    </Button>
                                                    <p className="text-xs leading-relaxed text-muted-foreground">
                                                        {item.summary}
                                                    </p>
                                                </div>
                                            );
                                        },
                                    )
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        This event is{' '}
                                        {(
                                            current.verification_status ??
                                            'not_submitted'
                                        ).replaceAll('_', ' ')}
                                        . No decision is waiting.
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>

                <Dialog
                    open={decision !== null}
                    onOpenChange={(open) => !open && setDecision(null)}
                >
                    <DialogContent className="max-h-[90dvh] overflow-y-auto">
                        {option && (
                            <>
                                <DialogHeader>
                                    <DialogTitle>{option.label}?</DialogTitle>
                                    <DialogDescription>
                                        Here is what happens when you confirm.
                                    </DialogDescription>
                                </DialogHeader>

                                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                                    {option.outcomes.map((outcome) => (
                                        <li key={outcome}>{outcome}</li>
                                    ))}
                                </ul>

                                <div className="space-y-2">
                                    <Label htmlFor="remarks">
                                        Remarks{' '}
                                        {option.remarksRequired
                                            ? '(required)'
                                            : '(optional)'}
                                    </Label>
                                    <Textarea
                                        id="remarks"
                                        value={form.data.remarks}
                                        onChange={(changeEvent) =>
                                            form.setData(
                                                'remarks',
                                                changeEvent.target.value,
                                            )
                                        }
                                        placeholder={
                                            option.remarksRequired
                                                ? 'Tell the organization what needs to change.'
                                                : 'Add a note for the organization.'
                                        }
                                    />
                                    {form.errors.remarks && (
                                        <p className="text-xs text-destructive">
                                            {form.errors.remarks}
                                        </p>
                                    )}
                                    {blockingError && (
                                        <p className="text-xs text-destructive">
                                            {blockingError}
                                        </p>
                                    )}
                                </div>

                                <DialogFooter className="flex-col gap-2 sm:flex-row">
                                    <Button
                                        variant="outline"
                                        onClick={() => setDecision(null)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        variant={
                                            option.variant === 'outline'
                                                ? 'default'
                                                : option.variant
                                        }
                                        disabled={
                                            form.processing || remarksMissing
                                        }
                                        onClick={submit}
                                    >
                                        {option.confirmLabel}
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
