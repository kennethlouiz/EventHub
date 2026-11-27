import { AlertCircle, Check, History, LoaderCircle } from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { DraftRecoveryState } from '@/hooks/use-event-draft';

export function EventDraftRecovery({ draft }: { draft: DraftRecoveryState }) {
    const restoreButton = useRef<HTMLButtonElement>(null);
    const Icon = draft.message
        ? AlertCircle
        : draft.status === 'saving' || !draft.ready
          ? LoaderCircle
          : Check;

    return (
        <>
            <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2 text-xs text-muted-foreground"
            >
                <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>
                    {draft.message ??
                        (!draft.ready
                            ? 'Checking saved work…'
                            : draft.pending
                              ? 'An unfinished draft is available.'
                              : draft.status === 'saving'
                                ? 'Saving your draft…'
                                : draft.savedAt
                                  ? 'Draft saved for this tab session.'
                                  : 'Your changes will be saved for this tab session.')}
                </span>
            </div>
            <Dialog open={Boolean(draft.pending)}>
                <DialogContent
                    showCloseButton={false}
                    onOpenAutoFocus={(event) => {
                        event.preventDefault();
                        restoreButton.current?.focus();
                    }}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        document
                            .querySelector<HTMLElement>('#title')
                            ?.focus({ preventScroll: true });
                    }}
                    onEscapeKeyDown={(event) => event.preventDefault()}
                    onInteractOutside={(event) => event.preventDefault()}
                >
                    <DialogHeader>
                        <History
                            aria-hidden="true"
                            className="mb-2 size-8 text-primary"
                        />
                        <DialogTitle>
                            Restore your unfinished draft?
                        </DialogTitle>
                        <DialogDescription>
                            You previously started{' '}
                            {draft.pending?.title
                                ? `“${draft.pending.title}”`
                                : 'creating an event'}
                            . Restore your saved fields and images to continue
                            where you left off.
                        </DialogDescription>
                    </DialogHeader>
                    {draft.pending && (
                        <p className="text-sm text-muted-foreground">
                            Last saved:{' '}
                            <time
                                dateTime={new Date(
                                    draft.pending.savedAt,
                                ).toISOString()}
                            >
                                {new Date(draft.pending.savedAt).toLocaleString(
                                    'en-PH',
                                )}
                            </time>
                        </p>
                    )}
                    <DialogFooter className="gap-2">
                        <Button
                            variant="outline"
                            disabled={!draft.ready}
                            onClick={() => void draft.discard()}
                        >
                            Discard and start new
                        </Button>
                        <Button
                            ref={restoreButton}
                            disabled={!draft.ready}
                            onClick={() => void draft.restore()}
                        >
                            {draft.ready ? 'Restore draft' : 'Restoring…'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
