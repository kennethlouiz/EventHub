import { Link } from '@inertiajs/react';
import { LockKeyhole } from 'lucide-react';

import type { EventSectionLink } from '@/lib/event-workspace-sections';
import { cn } from '@/lib/utils';

export function EventSectionNav({
    section,
    links,
}: {
    section: string;
    links: EventSectionLink[];
}) {
    return (
        <nav
            aria-label={`${section} sections`}
            className="flex items-center gap-1 overflow-x-auto border-b border-border pb-2"
        >
            {links.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    aria-current={item.isActive ? 'page' : undefined}
                    title={
                        item.restricted
                            ? `${item.title} — Not assigned`
                            : undefined
                    }
                    className={cn(
                        'inline-flex h-9 shrink-0 items-center gap-2 rounded-md px-4 text-sm font-medium whitespace-nowrap transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary',
                        item.isActive
                            ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                            : 'text-muted-foreground',
                    )}
                >
                    {item.restricted && (
                        <LockKeyhole className="size-3.5" aria-hidden="true" />
                    )}
                    {item.title}
                    {item.restricted && (
                        <span className="sr-only"> — Not assigned</span>
                    )}
                </Link>
            ))}
        </nav>
    );
}
