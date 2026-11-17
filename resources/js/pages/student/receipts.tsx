import { Head, Link } from '@inertiajs/react';
import {
    Calendar,
    ChevronRight,
    ExternalLink,
    FileText,
    Receipt,
    Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { index as studentEvents } from '@/actions/App/Http/Controllers/Student/EventController';
import {
    index as studentReceipts,
    show as showReceipt,
} from '@/actions/App/Http/Controllers/Student/ReceiptController';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, ReceiptResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Receipts', href: studentReceipts.url() },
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
    const [searchQuery, setSearchQuery] = useState('');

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

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Receipts" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 border-b border-border pb-8 md:flex-row md:items-end">
                    <div className="space-y-2">
                        <h2 className="text-3xl font-bold tracking-tight">
                            Receipts
                        </h2>
                        <p className="text-muted-foreground">
                            View payment receipts for events with registration
                            fees confirmed by your organization.
                        </p>
                    </div>
                    <div className="relative w-full md:w-72">
                        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search receipts..."
                            className="pl-9"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                {filteredReceipts.length > 0 ? (
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredReceipts.map((receipt) => (
                            <Card
                                key={receipt.id}
                                className="group overflow-hidden border-border transition-all hover:shadow-lg"
                            >
                                <CardHeader className="border-b border-primary/10 bg-primary/5 pb-6">
                                    <div className="mb-2 w-fit rounded-full bg-background p-3 shadow-sm transition-transform group-hover:scale-110">
                                        <Receipt className="h-8 w-8 text-primary" />
                                    </div>
                                    <CardTitle className="line-clamp-2 text-xl">
                                        {receipt.event.title}
                                    </CardTitle>
                                    <CardDescription className="font-medium text-primary">
                                        {organizationName(receipt)}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4 pt-6">
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div className="space-y-1">
                                            <p className="text-xs font-bold text-muted-foreground uppercase">
                                                Paid on
                                            </p>
                                            <div className="flex items-center gap-1 font-medium">
                                                <Calendar className="h-3 w-3" />
                                                {formatDate(receipt.paid_at)}
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-xs font-bold text-muted-foreground uppercase">
                                                Amount
                                            </p>
                                            <p className="text-lg font-bold">
                                                {receipt.fee != null
                                                    ? formatCurrency(
                                                          receipt.fee,
                                                      )
                                                    : '—'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between rounded bg-muted p-2 font-mono text-[10px]">
                                        <span className="text-muted-foreground">
                                            {receipt.receipt_number}
                                        </span>
                                    </div>
                                </CardContent>
                                <CardFooter>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="w-full"
                                        asChild
                                    >
                                        <Link
                                            href={showReceipt.url(receipt.id)}
                                        >
                                            <ExternalLink className="mr-2 h-4 w-4" />{' '}
                                            View Receipt
                                        </Link>
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                        <div className="mb-4 rounded-full bg-muted p-6">
                            <FileText className="h-12 w-12 text-muted-foreground/50" />
                        </div>
                        <h3 className="text-xl font-semibold">
                            No receipts yet
                        </h3>
                        <p className="mt-2 mb-6 max-w-md text-muted-foreground">
                            Receipts appear here after you register for a paid
                            event and your organization confirms your payment.
                        </p>
                        <Button asChild>
                            <Link
                                href={studentEvents.url()}
                                className="flex items-center"
                            >
                                Browse Events{' '}
                                <ChevronRight className="ml-2 h-4 w-4" />
                            </Link>
                        </Button>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
