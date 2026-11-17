import { Radio, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { CompetitionConnectionState } from '@/hooks/use-competition-updates';

interface CompetitionUpdatesStatusProps {
    state: CompetitionConnectionState;
    pending: boolean;
    refresh: () => void;
    blocked?: boolean;
}

export function CompetitionUpdatesStatus({
    state,
    pending,
    refresh,
    blocked = false,
}: CompetitionUpdatesStatusProps) {
    const label = pending
        ? 'Updates available'
        : state === 'live'
          ? 'Live updates'
          : state === 'polling'
            ? 'Refreshing every 15 seconds'
            : 'Reconnecting to live updates';

    return (
        <div
            className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
            role="status"
            aria-live="polite"
        >
            <Radio
                className={
                    state === 'live'
                        ? 'size-4 text-emerald-600 dark:text-emerald-400'
                        : 'size-4'
                }
            />
            <span>{label}</span>
            {pending && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        if (
                            !blocked ||
                            window.confirm(
                                'Discard your unfinished edits and load the latest scores?',
                            )
                        ) {
                            refresh();
                        }
                    }}
                >
                    <RefreshCw className="size-3.5" /> Refresh
                </Button>
            )}
        </div>
    );
}
