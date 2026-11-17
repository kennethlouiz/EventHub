import { Link } from '@inertiajs/react';
import { Printer } from 'lucide-react';

import { show as showReceipt } from '@/actions/App/Http/Controllers/Student/ReceiptController';
import { ReceiptPreview } from '@/components/receipts/receipt-preview';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { ReceiptResource } from '@/types';

export function ReceiptPreviewDialog({
    receipt,
    open,
    onOpenChange,
    studentName,
    studentNumber,
    department,
}: {
    receipt: ReceiptResource | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    studentName: string;
    studentNumber: string | null;
    department: string | null;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
                <DialogHeader className="shrink-0 border-b px-6 py-4 pr-12 text-left">
                    <DialogTitle>Receipt Preview</DialogTitle>
                    <DialogDescription className="line-clamp-2 break-words">
                        Payment receipt
                        {receipt ? ` for ${receipt.event.title}` : ''}
                    </DialogDescription>
                </DialogHeader>
                <div
                    role="region"
                    aria-label="Receipt details"
                    tabIndex={0}
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                >
                    {receipt && (
                        <ReceiptPreview
                            receipt={receipt}
                            studentName={studentName}
                            studentNumber={studentNumber}
                            department={department}
                        />
                    )}
                </div>
                <div className="flex shrink-0 flex-wrap justify-between gap-3 border-t bg-background p-4">
                    <Button
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                    >
                        Close
                    </Button>
                    {receipt && (
                        <Button asChild>
                            <Link href={showReceipt.url(receipt.id)}>
                                <Printer className="mr-2 size-4" /> Open / Print
                            </Link>
                        </Button>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
