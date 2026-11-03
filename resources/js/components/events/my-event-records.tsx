import { Link, usePage } from '@inertiajs/react';
import {
    Award,
    Download,
    ExternalLink,
    Printer,
    Receipt,
    Star,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';

import { index as evaluationsIndex } from '@/actions/App/Http/Controllers/Student/EvaluationController';
import {
    CertificatePreview,
    downloadCertificatePng,
} from '@/components/certificates/certificate-preview';
import {
    formatReceiptCurrency,
    formatReceiptDate,
    ReceiptPreview,
} from '@/components/receipts/receipt-preview';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type {
    CertificateResource,
    EventEvaluationSummary,
    EventResource,
    ReceiptResource,
} from '@/types';

interface MyEventRecordsProps {
    event: EventResource;
    receipt: ReceiptResource | null;
    evaluation: EventEvaluationSummary | null;
    certificate: CertificateResource | null;
}

type OpenDialog = 'receipt' | 'evaluation' | 'certificate' | null;

function RecordRow({
    icon,
    title,
    badge,
    children,
}: {
    icon: ReactNode;
    title: string;
    badge?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-semibold">
                    {icon}
                    {title}
                </p>
                {badge}
            </div>
            {children}
        </div>
    );
}

export function MyEventRecords({
    event,
    receipt,
    evaluation,
    certificate,
}: MyEventRecordsProps) {
    const { auth } = usePage().props;
    const [openDialog, setOpenDialog] = useState<OpenDialog>(null);

    const requiresPayment = Number(event.fee ?? 0) > 0 && !event.is_fee_exempt;

    const closeDialog = (open: boolean) => {
        if (!open) {
            setOpenDialog(null);
        }
    };

    const downloadCertificate = (cert: CertificateResource) => {
        downloadCertificatePng({
            templateUrl: cert.template_url,
            studentName: cert.student_name ?? auth.user.name,
            offsetY: cert.name_offset_y,
            offsetX: cert.name_offset_x,
            fontSize: cert.name_font_size,
            certificateSize: cert.certificate_size,
            eventTitle: cert.event_title,
            organization: cert.organization,
            dateLabel: formatReceiptDate(cert.issued_at),
            credentialId: cert.certificate_code,
            fileName: `${cert.certificate_code}.png`,
        });
    };

    return (
        <>
            <Card className="border-border" data-testid="my-event-records">
                <CardHeader>
                    <CardTitle>My Records</CardTitle>
                    <CardDescription>
                        Your receipt, evaluation and certificate for this event.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                    <RecordRow
                        icon={<Receipt className="size-4 text-primary" />}
                        title="Receipt"
                        badge={
                            receipt ? (
                                <Badge className="border-none bg-green-500/90 text-white">
                                    Paid
                                </Badge>
                            ) : requiresPayment ? (
                                <Badge className="border-none bg-amber-500 text-white">
                                    Payment pending
                                </Badge>
                            ) : null
                        }
                    >
                        {receipt ? (
                            <>
                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span className="font-mono">
                                        {receipt.receipt_number}
                                    </span>
                                    <span>
                                        {receipt.fee != null
                                            ? formatReceiptCurrency(receipt.fee)
                                            : '—'}{' '}
                                        · {formatReceiptDate(receipt.paid_at)}
                                    </span>
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="w-full"
                                    onClick={() => setOpenDialog('receipt')}
                                >
                                    <ExternalLink className="mr-2 size-4" />
                                    View receipt
                                </Button>
                            </>
                        ) : requiresPayment ? (
                            <p className="text-xs text-muted-foreground">
                                Your receipt appears here once the organization
                                confirms your payment.
                            </p>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                No payment required for this event.
                            </p>
                        )}
                    </RecordRow>

                    <RecordRow
                        icon={<Star className="size-4 text-primary" />}
                        title="Evaluation"
                        badge={
                            evaluation ? (
                                <Badge className="border-none bg-green-500/90 text-white">
                                    Submitted
                                </Badge>
                            ) : event.has_pending_evaluation ? (
                                <Badge className="border-none bg-blue-500/90 text-white">
                                    Pending
                                </Badge>
                            ) : null
                        }
                    >
                        {evaluation ? (
                            <>
                                <p className="text-xs text-muted-foreground">
                                    Submitted{' '}
                                    {formatReceiptDate(evaluation.submitted_at)}
                                    {evaluation.average_rating != null
                                        ? ` · Average rating ${evaluation.average_rating.toFixed(1)}/5`
                                        : ''}
                                </p>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="w-full"
                                    onClick={() => setOpenDialog('evaluation')}
                                >
                                    <ExternalLink className="mr-2 size-4" />
                                    View my responses
                                </Button>
                            </>
                        ) : event.has_pending_evaluation ? (
                            <Button size="sm" className="w-full" asChild>
                                <Link href={evaluationsIndex.url()}>
                                    <Star className="mr-2 size-4" />
                                    Evaluate this event
                                </Link>
                            </Button>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                {event.has_attended
                                    ? 'No evaluation is open for this event right now.'
                                    : 'Available after you attend the event.'}
                            </p>
                        )}
                    </RecordRow>

                    <RecordRow
                        icon={<Award className="size-4 text-primary" />}
                        title="Certificate"
                        badge={
                            certificate ? (
                                <Badge className="border-none bg-green-500/90 text-white">
                                    Issued
                                </Badge>
                            ) : null
                        }
                    >
                        {certificate ? (
                            <>
                                <p className="font-mono text-xs text-muted-foreground">
                                    ID: {certificate.certificate_code}
                                </p>
                                <div className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="flex-1"
                                        onClick={() =>
                                            setOpenDialog('certificate')
                                        }
                                    >
                                        <ExternalLink className="mr-2 size-4" />
                                        Preview
                                    </Button>
                                    <Button
                                        size="sm"
                                        className="flex-1"
                                        onClick={() =>
                                            downloadCertificate(certificate)
                                        }
                                    >
                                        <Download className="mr-2 size-4" />
                                        PNG
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                Issued after you submit your evaluation.
                            </p>
                        )}
                    </RecordRow>
                </CardContent>
            </Card>

            <Dialog open={openDialog === 'receipt'} onOpenChange={closeDialog}>
                <DialogContent className="overflow-hidden p-0 sm:max-w-2xl">
                    <DialogHeader className="sr-only">
                        <DialogTitle>Receipt Preview</DialogTitle>
                        <DialogDescription>
                            Payment receipt for {event.title}
                        </DialogDescription>
                    </DialogHeader>
                    {receipt && (
                        <ReceiptPreview
                            receipt={receipt}
                            studentName={auth.user.name}
                            studentNumber={auth.user.student_number ?? null}
                            department={auth.user.department ?? null}
                        />
                    )}
                    <div className="flex justify-between gap-4 border-t bg-background p-4">
                        <Button
                            variant="outline"
                            onClick={() => setOpenDialog(null)}
                        >
                            Close
                        </Button>
                        <Button onClick={() => window.print()}>
                            <Printer className="mr-2 size-4" /> Print
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog
                open={openDialog === 'evaluation'}
                onOpenChange={closeDialog}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>My evaluation</DialogTitle>
                        <DialogDescription>
                            Your submitted responses for {event.title}.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3">
                        {evaluation?.answers.map((answer) => (
                            <div
                                key={answer.question_id}
                                className="space-y-1 rounded-lg border border-border bg-muted/30 p-3 text-sm"
                            >
                                <p className="font-semibold">
                                    {answer.question_text ?? 'Question'}
                                </p>
                                <p className="whitespace-pre-wrap text-muted-foreground">
                                    {answer.answer_rating != null
                                        ? `${answer.answer_rating}/5`
                                        : answer.answer_text || '—'}
                                </p>
                            </div>
                        ))}
                        {evaluation?.answers.length === 0 && (
                            <p className="text-sm text-muted-foreground">
                                No answers were recorded.
                            </p>
                        )}
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog
                open={openDialog === 'certificate'}
                onOpenChange={closeDialog}
            >
                <DialogContent className="overflow-hidden p-0 sm:max-w-4xl">
                    <DialogHeader className="sr-only">
                        <DialogTitle>
                            {certificate?.event_title ?? 'Certificate'}
                        </DialogTitle>
                        <DialogDescription>
                            Certificate preview
                        </DialogDescription>
                    </DialogHeader>
                    {certificate && (
                        <div className="bg-muted/20 p-2 sm:p-4">
                            <CertificatePreview
                                templateUrl={certificate.template_url}
                                studentName={
                                    certificate.student_name ?? auth.user.name
                                }
                                offsetY={certificate.name_offset_y}
                                offsetX={certificate.name_offset_x}
                                fontSize={certificate.name_font_size}
                                certificateSize={certificate.certificate_size}
                                eventTitle={certificate.event_title}
                                organization={certificate.organization}
                                dateLabel={formatReceiptDate(
                                    certificate.issued_at,
                                )}
                                credentialId={certificate.certificate_code}
                            />
                        </div>
                    )}
                    <div className="flex justify-between gap-4 border-t bg-background p-4">
                        <Button
                            variant="outline"
                            onClick={() => setOpenDialog(null)}
                        >
                            Close
                        </Button>
                        {certificate && (
                            <Button
                                onClick={() => downloadCertificate(certificate)}
                            >
                                <Download className="mr-2 size-4" /> Download
                                PNG
                            </Button>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
