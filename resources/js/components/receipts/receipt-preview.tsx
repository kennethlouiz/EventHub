import { Calendar, MapPin, Receipt } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import type { ReceiptResource } from '@/types';

function organizationName(receipt: ReceiptResource): string {
    return receipt.event.organization?.name || 'CSPC Organization';
}

export function formatReceiptDate(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });
}

export function formatReceiptCurrency(amount: number): string {
    return `₱${amount.toFixed(2)}`;
}

export function ReceiptPreview({
    receipt,
    studentName,
    studentNumber,
    department,
}: {
    receipt: ReceiptResource;
    studentName: string;
    studentNumber: string | null;
    department: string | null;
}) {
    return (
        <div className="receipt-preview bg-stone-50 p-8 md:p-10 relative overflow-hidden text-slate-800">
            <div className="absolute inset-4 border border-dashed border-slate-300" />
            <div className="relative z-10 space-y-6">
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">CSPC EventHub</p>
                        <h3 className="text-2xl font-bold text-slate-900 mt-1">Payment Receipt</h3>
                    </div>
                    <Receipt className="h-10 w-10 text-slate-400 shrink-0" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                        <p className="text-xs uppercase font-bold text-slate-500">Receipt No.</p>
                        <p className="font-mono font-semibold">{receipt.receipt_number}</p>
                    </div>
                    <div>
                        <p className="text-xs uppercase font-bold text-slate-500">Date Paid</p>
                        <p className="font-semibold">{formatReceiptDate(receipt.paid_at)}</p>
                    </div>
                    <div>
                        <p className="text-xs uppercase font-bold text-slate-500">Student</p>
                        <p className="font-semibold">{studentName}</p>
                        {studentNumber && <p className="text-slate-600">{studentNumber}</p>}
                    </div>
                    <div>
                        <p className="text-xs uppercase font-bold text-slate-500">Department</p>
                        <p className="font-semibold">{department ?? '—'}</p>
                    </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-card p-4 space-y-3 dark:bg-white">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <p className="text-xs uppercase font-bold text-slate-500">Event</p>
                            <p className="font-bold text-lg">{receipt.event.title}</p>
                            <p className="text-sm text-slate-600">{organizationName(receipt)}</p>
                        </div>
                        <Badge variant="outline" className="capitalize shrink-0">
                            {receipt.event.category}
                        </Badge>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-600">
                        <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 shrink-0" />
                            {formatReceiptDate(receipt.event.start_datetime)}
                        </div>
                        <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 shrink-0" />
                            {receipt.event.venue ?? 'Venue TBA'}
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                    <span className="text-sm font-bold uppercase tracking-wider text-slate-500">Amount Paid</span>
                    <span className="text-3xl font-black text-slate-900">
                        {receipt.fee != null ? formatReceiptCurrency(receipt.fee) : '—'}
                    </span>
                </div>

                <p className="text-xs text-slate-500 text-center">
                    Registered on {formatReceiptDate(receipt.registered_at)} • Issued via CSPC EventHub
                </p>
            </div>
        </div>
    );
}
