import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Printer } from 'lucide-react';

import { index as studentReceipts } from '@/actions/App/Http/Controllers/Student/ReceiptController';
import { ReceiptPreview } from '@/components/receipts/receipt-preview';
import { Button } from '@/components/ui/button';
import type { ReceiptResource } from '@/types';

export default function Receipt({
    receipt,
    payer,
    backUrl,
}: {
    receipt: { data: ReceiptResource };
    payer?: {
        name: string;
        student_number: string | null;
        department: string | null;
    };
    backUrl?: string;
}) {
    const { auth } = usePage().props;
    const recipient = payer ?? receipt.data.payer ?? auth.user;
    const background = receipt.data.template;
    const landscape =
        background != null && background.width > background.height;
    const maxPrintWidth = background
        ? Math.min(
              landscape ? 261 : 174,
              ((landscape ? 174 : 261) * background.width) / background.height,
          )
        : 174;

    return (
        <main className="min-h-screen bg-muted px-4 py-6 print:min-h-0 print:bg-white print:p-0">
            <Head title={`Receipt ${receipt.data.receipt_number}`} />
            <style>{`
                @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 18mm; }
                @media print {
                    html, body { background: white !important; color: #0f172a !important; }
                    [data-sonner-toaster] { display: none !important; }
                    .receipt-preview { break-inside: avoid; }
                    .receipt-template-canvas { width: ${maxPrintWidth}mm !important; max-width: 100%; margin-inline: auto; break-inside: avoid; }
                }
            `}</style>
            <nav
                aria-label="Receipt actions"
                className="mx-auto mb-6 flex max-w-[210mm] flex-wrap justify-between gap-3 print:hidden"
            >
                <Button variant="outline" asChild>
                    <Link href={backUrl ?? studentReceipts.url()}>
                        <ArrowLeft className="size-4" />{' '}
                        {backUrl?.startsWith('/organization/')
                            ? 'Back to participants'
                            : 'Back to receipts'}
                    </Link>
                </Button>
                <Button onClick={() => window.print()}>
                    <Printer className="size-4" /> Print receipt
                </Button>
            </nav>
            <div className="mx-auto max-w-[210mm] overflow-hidden rounded-lg border border-border shadow-sm print:max-w-none print:rounded-none print:border-0 print:shadow-none">
                <ReceiptPreview
                    receipt={receipt.data}
                    studentName={recipient.name}
                    studentNumber={recipient.student_number ?? null}
                    department={recipient.department ?? null}
                />
            </div>
        </main>
    );
}
