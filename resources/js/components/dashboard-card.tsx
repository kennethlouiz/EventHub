import type { LucideIcon } from 'lucide-react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface DashboardCardProps {
    title: string;
    value: string | number;
    description?: string;
    icon?: LucideIcon;
    trend?: {
        value: number;
        label: string;
    };
    iconClassName?: string;
    className?: string;
}

export function DashboardCard({
    title,
    value,
    description,
    icon: Icon,
    trend,
    iconClassName,
    className,
}: DashboardCardProps) {
    const isPositiveTrend = trend && trend.value >= 0;

    return (
        <Card className={cn('relative overflow-hidden', className)}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-muted-foreground text-sm font-medium">
                    {title}
                </CardTitle>
                {Icon && (
                    <div
                        className={cn(
                            'flex h-9 w-9 items-center justify-center rounded-lg',
                            iconClassName ?? 'bg-muted text-muted-foreground',
                        )}
                    >
                        <Icon className="h-5 w-5" />
                    </div>
                )}
            </CardHeader>
            <CardContent>
                <div className="text-3xl font-bold tracking-tight">{value}</div>
                <div className="mt-1 flex items-center gap-2">
                    {trend && (
                        <span
                            className={cn(
                                'inline-flex items-center gap-0.5 text-xs font-medium',
                                isPositiveTrend
                                    ? 'text-green-600 dark:text-green-400'
                                    : 'text-red-600 dark:text-red-400',
                            )}
                        >
                            {isPositiveTrend ? (
                                <TrendingUp className="h-3 w-3" />
                            ) : (
                                <TrendingDown className="h-3 w-3" />
                            )}
                            {Math.abs(trend.value)}%
                        </span>
                    )}
                    {(description || trend?.label) && (
                        <p className="text-muted-foreground text-xs">
                            {description ?? trend?.label}
                        </p>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
