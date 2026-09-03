import { Info } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface StatCardProps {
    label: string;
    value: string | number;
    description: string;
    icon?: React.ComponentType<{ className?: string }>;
    accent?: string;
}

export function StatCard({
    label,
    value,
    description,
    icon: Icon,
    accent,
}: StatCardProps) {
    return (
        <Card className="border-border shadow-sm">
            <CardContent className="flex items-start justify-between gap-3 p-5">
                <div className="min-w-0 space-y-1">
                    <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                        {label}
                    </p>
                    <p
                        className="truncate text-2xl font-black"
                        data-testid={`stat-${label}`}
                    >
                        {value}
                    </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    {Icon !== undefined && (
                        <div
                            className={cn(
                                'grid size-9 place-items-center rounded-xl bg-primary/10 text-primary',
                                accent,
                            )}
                        >
                            <Icon className="size-4" />
                        </div>
                    )}
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                aria-label={`How is ${label} calculated?`}
                                className="text-muted-foreground/70 transition-colors hover:text-muted-foreground"
                            >
                                <Info className="size-4" />
                            </button>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-56 leading-relaxed">
                            {description}
                        </TooltipContent>
                    </Tooltip>
                </div>
            </CardContent>
        </Card>
    );
}
