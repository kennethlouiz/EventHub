import { CheckCircle2, Receipt } from 'lucide-react';

import { ReceiptTemplateCanvas } from '@/components/receipts/receipt-template-canvas';
import {
    formatReceiptDate,
    receiptTemplateValues,
} from '@/lib/receipt-template';
import type { ReceiptResource } from '@/types';

export {
    formatReceiptCurrency,
    formatReceiptDate,
} from '@/lib/receipt-template';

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
    const values = receiptTemplateValues(
        receipt,
        studentName,
        studentNumber,
        department,
    );
    const issuer = values.organization_name;
    const amount = values.amount;

    const isCurrentDefault =
        receipt.layout === 'default' && receipt.layout_version === 2;

    if (receipt.layout === 'goods' || isCurrentDefault) {
        return (
            <article className="receipt-preview bg-white p-6 text-slate-900 sm:p-10 print:p-0">
                <header className="border-y-2 border-teal-800 py-5 print:border-slate-900">
                    <p className="text-sm font-semibold break-words text-teal-900 print:text-slate-900">
                        {issuer}
                    </p>
                    <h1 className="mt-1 text-3xl leading-tight font-bold">
                        {isCurrentDefault
                            ? 'Registration/Event Fee Receipt'
                            : 'Goods Receipt'}
                    </h1>
                    <p className="mt-2 text-sm">
                        Receipt No.{' '}
                        <span className="font-mono font-semibold">
                            {receipt.receipt_number}
                        </span>
                    </p>
                </header>

                <dl className="grid gap-5 border-b border-slate-300 py-6 text-sm sm:grid-cols-2 print:grid-cols-2">
                    <div className="min-w-0 space-y-1 sm:row-span-2 print:row-span-2">
                        <dt className="font-semibold text-slate-600">
                            Received from
                        </dt>
                        <dd className="font-semibold break-words">
                            {values.student_name}
                        </dd>
                        {(receipt.payer
                            ? receipt.payer.student_number
                            : studentNumber) && (
                            <dd className="break-words">
                                {values.student_number}
                            </dd>
                        )}
                        <dd className="break-words">{values.department}</dd>
                    </div>
                    <div className="min-w-0 space-y-1">
                        <dt className="font-semibold text-slate-600">Event</dt>
                        <dd className="font-semibold break-words">
                            {receipt.event.title}
                        </dd>
                    </div>
                    <div className="min-w-0 space-y-1">
                        <dt className="font-semibold text-slate-600">
                            Date paid
                        </dt>
                        <dd>{formatReceiptDate(receipt.paid_at)}</dd>
                    </div>
                </dl>

                <dl className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border border-teal-800 px-4 py-3 print:border-slate-900">
                    <dt className="font-semibold">Total amount paid</dt>
                    <dd className="text-2xl font-bold tabular-nums">
                        {amount}
                    </dd>
                </dl>
            </article>
        );
    }

    if (receipt.template) {
        return (
            <article className="receipt-preview">
                <ReceiptTemplateCanvas
                    template={receipt.template}
                    values={values}
                />
            </article>
        );
    }

    return (
        <article className="receipt-preview space-y-8 bg-white p-6 text-slate-900 sm:p-12 print:p-0">
            <header className="space-y-6 border-b-2 border-slate-900 pb-6">
                <div className="flex items-center justify-between gap-4">
                    <p className="text-sm font-bold tracking-widest uppercase">
                        CSPC EventHub
                    </p>
                    <Receipt
                        className="size-8 shrink-0 text-slate-500"
                        aria-hidden="true"
                    />
                </div>
                <div className="space-y-2">
                    <h1 className="text-2xl leading-tight font-bold sm:text-3xl">
                        Event Registration Fee Receipt
                    </h1>
                    <p className="text-sm text-slate-600">
                        Issued by{' '}
                        <span className="font-semibold text-slate-900">
                            {issuer}
                        </span>
                    </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
                    <p>
                        Receipt No.{' '}
                        <span className="font-mono font-bold">
                            {receipt.receipt_number}
                        </span>
                    </p>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="size-4" aria-hidden="true" />{' '}
                        Paid
                    </span>
                </div>
            </header>
            <dl className="grid grid-cols-1 gap-5 text-sm sm:grid-cols-2 print:grid-cols-2">
                <div className="space-y-1">
                    <dt className="font-semibold text-slate-500">
                        Received from
                    </dt>
                    <dd className="font-semibold break-words">
                        {values.student_name}
                    </dd>
                    {(receipt.payer
                        ? receipt.payer.student_number
                        : studentNumber) && <dd>{values.student_number}</dd>}
                </div>
                <div className="space-y-1">
                    <dt className="font-semibold text-slate-500">Date paid</dt>
                    <dd>{formatReceiptDate(receipt.paid_at)}</dd>
                </div>
                <div className="space-y-1">
                    <dt className="font-semibold text-slate-500">Department</dt>
                    <dd>{values.department}</dd>
                </div>
                <div className="space-y-1">
                    <dt className="font-semibold text-slate-500">
                        Date registered
                    </dt>
                    <dd>{formatReceiptDate(receipt.registered_at)}</dd>
                </div>
            </dl>
            <section className="space-y-2 text-sm" aria-label="Event details">
                <h2 className="font-semibold text-slate-500">Event</h2>
                <p className="text-lg font-bold break-words">
                    {receipt.event.title}
                </p>
                <p>
                    {formatReceiptDate(receipt.event.start_datetime)} |{' '}
                    {receipt.event.venue ?? 'Venue TBA'}
                </p>
            </section>
            <table className="w-full table-fixed border-collapse text-sm">
                <caption className="sr-only">
                    Registration fee payment breakdown
                </caption>
                <thead>
                    <tr className="border-y border-slate-300">
                        <th
                            scope="col"
                            className="w-2/3 py-3 text-left font-semibold"
                        >
                            Description
                        </th>
                        <th
                            scope="col"
                            className="py-3 text-right font-semibold"
                        >
                            Amount
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr className="border-b border-slate-300">
                        <td className="py-5 pr-4">Event registration fee</td>
                        <td className="py-5 text-right tabular-nums">
                            {amount}
                        </td>
                    </tr>
                </tbody>
                <tfoot>
                    <tr>
                        <th scope="row" className="py-5 text-left font-bold">
                            Total amount paid
                        </th>
                        <td className="py-5 text-right text-xl font-bold tabular-nums">
                            {amount}
                        </td>
                    </tr>
                </tfoot>
            </table>
            <footer className="border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-500">
                <p>
                    Payment confirmed by {issuer} for the event registration
                    listed above.
                </p>
                <p>Generated through CSPC EventHub.</p>
            </footer>
        </article>
    );
}
