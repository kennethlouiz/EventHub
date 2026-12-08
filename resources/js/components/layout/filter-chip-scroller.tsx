import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

type FilterChipScrollerProps = {
    children: ReactNode;
    className?: string;
    leading?: ReactNode;
};

export function FilterChipScroller({
    children,
    className,
    leading,
}: FilterChipScrollerProps) {
    return (
        <div
            className={cn(
                'flex w-full min-w-0 items-center gap-2',
                className,
            )}
        >
            {leading}
            <div className="scrollbar-thin flex min-w-0 flex-1 snap-x snap-mandatory items-center gap-2 overflow-x-auto pb-1 [-webkit-overflow-scrolling:touch]">
                {children}
            </div>
        </div>
    );
}