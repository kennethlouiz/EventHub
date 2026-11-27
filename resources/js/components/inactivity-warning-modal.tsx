import { router } from '@inertiajs/react';
import { AlertCircle, LogOut } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { clearEventDraftSession } from '@/lib/event-drafts';

interface InactivityWarningModalProps {
    isOpen: boolean;
    secondsRemaining: number | null;
    idleMinutes?: number;
    onDismiss: () => void;
    onLogout?: () => void;
}

export default function InactivityWarningModal({
    isOpen,
    secondsRemaining,
    idleMinutes = 10,
    onDismiss,
    onLogout,
}: InactivityWarningModalProps) {
    const isLoggingOutRef = useRef(false);

    const handleLogout = useCallback(() => {
        if (isLoggingOutRef.current) {
            return;
        }
        isLoggingOutRef.current = true;
        clearEventDraftSession();

        try {
            localStorage.setItem('eventhub_session_logged_out', String(Date.now()));
            sessionStorage.clear();
            router.clearHistory();
        } catch {
            // Ignore storage errors
        }

        if (onLogout) {
            onLogout();
        } else {
            router.post('/logout', {}, { replace: true });
        }
    }, [onLogout]);

    const formatTime = (seconds: number | null) => {
        if (seconds === null) return '01:00';

        const minutes = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    // Auto-logout when countdown reaches 0
    useEffect(() => {
        if (isOpen && secondsRemaining !== null && secondsRemaining <= 0) {
            handleLogout();
        }
    }, [isOpen, secondsRemaining, handleLogout]);

    const idleLabel = idleMinutes === 1 ? '1 minute' : `${idleMinutes} minutes`;

    return (
        <Dialog
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) {
                    onDismiss();
                }
            }}
        >
            <DialogContent
                className="sm:max-w-md"
                onPointerDownOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
            >
                <DialogHeader className="space-y-3">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <AlertCircle className="h-6 w-6" />
                    </div>
                    <DialogTitle className="text-center text-lg font-semibold">
                        Session Timeout Warning
                    </DialogTitle>
                    <DialogDescription className="text-center text-sm text-muted-foreground">
                        You have been inactive for {idleLabel}. For your security, you will be automatically logged out in{' '}
                        <span className="font-bold text-foreground tabular-nums text-base">
                            {formatTime(secondsRemaining)}
                        </span>
                        .
                    </DialogDescription>
                </DialogHeader>

                <div className="mt-4 flex flex-col gap-2.5">
                    <Button onClick={onDismiss} className="w-full font-medium" variant="default">
                        Stay Logged In
                    </Button>
                    <Button
                        onClick={handleLogout}
                        className="w-full"
                        variant="outline"
                    >
                        <LogOut className="mr-2 h-4 w-4" />
                        Log Out Now
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
