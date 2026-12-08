import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

type DataTableShellProps = {
    children: ReactNode;
    className?: string;
};

export function DataTableShell({ children, className }: DataTableShellProps) {
    return (
        <div
            className={cn(
                'scrollbar-thin -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0',
                className,
            )}
        >
            {children}
        </div>
    );
}