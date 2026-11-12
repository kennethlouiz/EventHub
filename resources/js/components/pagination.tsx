import { Link } from '@inertiajs/react';

import { cn } from '@/lib/utils';
import type { PaginationMeta } from '@/types';

interface PaginationProps {
    meta: PaginationMeta;
    className?: string;
    preserveState?: boolean;
}

export function Pagination({
    meta,
    className,
    preserveState = false,
}: PaginationProps) {
    if (meta.last_page <= 1) {
        return null;
    }

    return (
        <div
            className={cn(
                'flex flex-wrap items-center justify-between gap-4',
                className,
            )}
        >
            <p className="text-sm text-muted-foreground">
                Showing {meta.from ?? 0} to {meta.to ?? 0} of {meta.total}{' '}
                results
            </p>
            <div className="flex flex-wrap items-center gap-1">
                {meta.links.map((link, idx) => (
                    <Link
                        key={`${link.label}-${idx}`}
                        href={link.url ?? '#'}
                        preserveScroll
                        preserveState={preserveState}
                        className={cn(
                            'inline-flex h-9 min-w-9 items-center justify-center rounded-md border border-border px-3 text-sm transition-colors',
                            link.active &&
                                'border-primary bg-primary text-primary-foreground',
                            !link.url && 'pointer-events-none opacity-50',
                            link.url && !link.active && 'hover:bg-muted',
                        )}
                        dangerouslySetInnerHTML={{ __html: link.label }}
                    />
                ))}
            </div>
        </div>
    );
}
