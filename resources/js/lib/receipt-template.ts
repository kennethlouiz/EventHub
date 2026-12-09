import type { ReceiptResource } from '@/types';

export type ReceiptFieldKey =
    | 'student_name'
    | 'student_number'
    | 'receipt_number'
    | 'paid_at'
    | 'event_title'
    | 'amount'
    | 'organization_name'
    | 'department';

export interface ReceiptFieldLayout {
    enabled?: boolean;
    x: number;
    y: number;
    width: number;
    font_size: number;
    color: string;
    align: 'left' | 'center' | 'right';
}

export interface ReceiptTemplate {
    image_url: string;
    width: number;
    height: number;
    fields: Record<ReceiptFieldKey, ReceiptFieldLayout>;
}

/**
 * Clamp a field's percentage-based position/width and rendering options.
 *
 * Coordinates refer to the image canvas, not CSS pixels. Width changes respect
 * the left edge; moving the field respects its current width.
 */
export function updateReceiptTemplateField(
    fields: Record<ReceiptFieldKey, ReceiptFieldLayout>,
    selected: ReceiptFieldKey,
    values: Partial<ReceiptFieldLayout>,
): Record<ReceiptFieldKey, ReceiptFieldLayout> {
    const current = fields[selected];
    const next = { ...current, ...values };
    const clamp = (
        value: number,
        min: number,
        max: number,
        fallback: number,
    ) =>
        Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

    if (values.width !== undefined) {
        const left =
            values.x === undefined
                ? current.x
                : clamp(values.x, 0, 99, current.x);
        next.width = clamp(values.width, 1, 100 - left, current.width);
    }
    if (values.x !== undefined) {
        next.x = clamp(values.x, 0, 100 - next.width, current.x);
    }
    if (values.y !== undefined) {
        next.y = clamp(values.y, 0, 99, current.y);
    }
    if (values.font_size !== undefined) {
        next.font_size = Math.round(
            clamp(values.font_size, 8, 40, current.font_size),
        );
    }

    return { ...fields, [selected]: next };
}

export function centerReceiptFieldLayout(
    layout: ReceiptFieldLayout,
): ReceiptFieldLayout {
    return {
        ...layout,
        x: Math.round(((100 - layout.width) / 2) * 10) / 10,
        align: 'center',
    };
}

export function fitReceiptFieldWidth(
    layout: ReceiptFieldLayout,
    measuredWidth: number,
): Pick<ReceiptFieldLayout, 'x' | 'width'> {
    if (!Number.isFinite(measuredWidth) || measuredWidth <= 0) {
        return { x: layout.x, width: layout.width };
    }
    const width = Math.min(
        100,
        Math.max(1, Math.ceil(measuredWidth * 10) / 10),
    );
    const alignment =
        layout.align === 'right' ? 1 : layout.align === 'center' ? 0.5 : 0;
    const x = Math.min(
        100 - width,
        Math.max(0, layout.x + (layout.width - width) * alignment),
    );
    return { x, width };
}

export const RECEIPT_FIELDS: { key: ReceiptFieldKey; label: string }[] = [
    { key: 'student_name', label: 'Student name' },
    { key: 'student_number', label: 'Student number' },
    { key: 'receipt_number', label: 'Receipt number' },
    { key: 'paid_at', label: 'Date paid' },
    { key: 'event_title', label: 'Event title' },
    { key: 'amount', label: 'Amount paid' },
    { key: 'organization_name', label: 'Organization name' },
    { key: 'department', label: 'Department' },
];

export function formatReceiptDate(iso: string | null): string {
    if (!iso || Number.isNaN(new Date(iso).getTime())) {
        return 'Not available';
    }

    return new Date(iso).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'Asia/Manila',
    });
}

export function formatReceiptCurrency(amount: number): string {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
    }).format(amount);
}

/**
 * Prefer the immutable payer snapshot, falling back for legacy receipts without one.
 *
 * Date formatting here explicitly uses Asia/Manila and currency uses PHP.
 */
export function receiptTemplateValues(
    receipt: ReceiptResource,
    studentName: string,
    studentNumber: string | null,
    department: string | null,
): Record<ReceiptFieldKey, string> {
    const payer = receipt.payer ?? {
        name: studentName,
        student_number: studentNumber,
        department,
    };

    return {
        student_name: payer.name,
        student_number: payer.student_number ?? 'Not provided',
        receipt_number: receipt.receipt_number,
        paid_at: formatReceiptDate(receipt.paid_at),
        event_title: receipt.event.title,
        amount:
            receipt.fee != null
                ? formatReceiptCurrency(receipt.fee)
                : 'Not available',
        organization_name:
            receipt.event.organization?.name || 'CSPC Organization',
        department: payer.department ?? 'Not provided',
    };
}
