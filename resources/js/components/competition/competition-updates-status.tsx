import { RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface CompetitionUpdatesStatusProps {
    pending: boolean;
    refresh: () => void;
    blocked?: boolean;
}

export function CompetitionUpdatesStatus({
    pending,
    refresh,
    blocked = false,
}: CompetitionUpdatesStatusProps) {
    const paused = blocked && pending;

    return (
        <div
            className={
                paused
                    ? 'mx-auto flex w-full max-w-7xl flex-wrap items-center gap-2 px-4 pt-3 text-sm text-muted-foreground'
                    : 'sr-only'
            }
        >
            <span role="status">
                {paused ? 'Updates paused while you edit' : ''}
            </span>
            {paused && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        if (
                            window.confirm(
                                'Discard your unfinished edits and load the latest updates?',
                            )
                        ) {
                            refresh();
                        }
                    }}
                >
                    <RefreshCw className="size-3.5" /> Refresh now
                </Button>
            )}
        </div>
    );
}
