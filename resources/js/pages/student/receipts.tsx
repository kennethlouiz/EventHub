import { Head, Link, usePage } from '@inertiajs/react';
import {
    Calendar,
    ChevronRight,
    ExternalLink,
    FileText,
    Printer,
    Receipt,
    Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { ReceiptPreview } from '@/components/receipts/receipt-preview';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, ReceiptResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Receipts', href: '/student/receipts' },
];

interface ReceiptsProps {
    receipts: { data: ReceiptResource[] };
}

function organizationName(receipt: ReceiptResource): string {
    return receipt.event.organization?.name || 'CSPC Organization';
}

function formatDate(iso: string | null): string {
    if (!iso) {
        return '—';
    }

    return new Date(iso).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });
}

function formatCurrency(amount: number): string {
    return `₱${amount.toFixed(2)}`;
}

export default function Receipts({ receipts }: ReceiptsProps) {
    const { auth } = usePage().props;
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedReceipt, setSelectedReceipt] = useState<ReceiptResource | null>(null);

    const filteredReceipts = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) {
            return receipts.data;
        }

        return receipts.data.filter((receipt) => {
            return (
                receipt.event.title.toLowerCase().includes(query) ||
                receipt.receipt_number.toLowerCase().includes(query) ||
                organizationName(receipt).toLowerCase().includes(query)
            );
        });
    }, [receipts.data, searchQuery]);

    const handlePrint = () => {
        window.print();
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Receipts" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-8">
                    <div className="space-y-2">
                        <h2 className="text-3xl font-bold tracking-tight">Receipts</h2>
                        <p className="text-muted-foreground">
                            View payment receipts for events with registration fees confirmed by your organization.
                        </p>
                    </div>
                    <div className="relative w-full md:w-72">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search receipts..."
                            className="pl-9"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                {filteredReceipts.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredReceipts.map((receipt) => (
                            <Card key={receipt.id} className="group overflow-hidden border-border hover:shadow-lg transition-all">
                                <CardHeader className="bg-primary/5 border-b border-primary/10 pb-6">
                                    <div className="bg-background p-3 rounded-full w-fit shadow-sm mb-2 group-hover:scale-110 transition-transform">
                                        <Receipt className="h-8 w-8 text-primary" />
                                    </div>
                                    <CardTitle className="text-xl line-clamp-2">{receipt.event.title}</CardTitle>
                                    <CardDescription className="font-medium text-primary">
                                        {organizationName(receipt)}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="pt-6 space-y-4">
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div className="space-y-1">
                                            <p className="text-muted-foreground text-xs uppercase font-bold">Paid on</p>
                                            <div className="flex items-center gap-1 font-medium">
                                                <Calendar className="h-3 w-3" />
                                                {formatDate(receipt.paid_at)}
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-muted-foreground text-xs uppercase font-bold">Amount</p>
                                            <p className="font-bold text-lg">
                                                {receipt.fee != null ? formatCurrency(receipt.fee) : '—'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="bg-muted p-2 rounded flex items-center justify-between text-[10px] font-mono">
                                        <span className="text-muted-foreground">{receipt.receipt_number}</span>
                                    </div>
                                </CardContent>
                                <CardFooter>
                                    <Dialog
                                        open={selectedReceipt?.id === receipt.id}
                                        onOpenChange={(open) => {
                                            if (!open) {
                                                setSelectedReceipt(null);
                                            }
                                        }}
                                    >
                                        <DialogTrigger asChild>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="w-full"
                                                onClick={() => setSelectedReceipt(receipt)}
                                            >
                                                <ExternalLink className="mr-2 h-4 w-4" /> View Receipt
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent className="sm:max-w-2xl overflow-hidden p-0">
                                            <DialogHeader className="sr-only">
                                                <DialogTitle>Receipt Preview</DialogTitle>
                                                <DialogDescription>
                                                    Payment receipt for {receipt.event.title}
                                                </DialogDescription>
                                            </DialogHeader>
                                            {selectedReceipt && (
                                                <ReceiptPreview
                                                    receipt={selectedReceipt}
                                                    studentName={auth.user.name}
                                                    studentNumber={auth.user.student_number ?? null}
                                                    department={auth.user.department ?? null}
                                                />
                                            )}
                                            <div className="p-4 bg-background border-t flex justify-between gap-4">
                                                <Button
                                                    variant="outline"
                                                    onClick={() => setSelectedReceipt(null)}
                                                >
                                                    Close
                                                </Button>
                                                <Button onClick={handlePrint}>
                                                    <Printer className="mr-2 h-4 w-4" /> Print
                                                </Button>
                                            </div>
                                        </DialogContent>
                                    </Dialog>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                        <div className="bg-muted p-6 rounded-full mb-4">
                            <FileText className="h-12 w-12 text-muted-foreground/50" />
                        </div>
                        <h3 className="text-xl font-semibold">No receipts yet</h3>
                        <p className="text-muted-foreground max-w-md mt-2 mb-6">
                            Receipts appear here after you register for a paid event and your organization confirms your payment.
                        </p>
                        <Button asChild>
                            <Link href="/student/events" className="flex items-center">
                                Browse Events <ChevronRight className="ml-2 h-4 w-4" />
                            </Link>
                        </Button>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
