import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
    icon: LucideIcon;
    title: string;
    hint?: string;
}

export function EmptyState({ icon: Icon, title, hint }: EmptyStateProps) {
    return (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-10 text-center">
            <Icon className="size-8 text-muted-foreground/50" aria-hidden />
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            {hint !== undefined && (
                <p className="max-w-xs text-xs text-muted-foreground/70">
                    {hint}
                </p>
            )}
        </div>
    );
}
