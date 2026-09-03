import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

interface InactivityWarningModalProps {
    isOpen: boolean;
    secondsRemaining: number | null;
    onDismiss: () => void;
}

export default function InactivityWarningModal({
    isOpen,
    secondsRemaining,
    onDismiss,
}: InactivityWarningModalProps) {
    const handleLogout = () => {
        router.post('/logout');
    };

    const formatTime = (seconds: number | null) => {
        if (seconds === null) return '00:00';

        const minutes = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    // Auto-logout when countdown reaches 0
    useEffect(() => {
        if (isOpen && secondsRemaining === 0) {
            handleLogout();
        }
    }, [isOpen, secondsRemaining]);

    return (
        <Dialog open={isOpen} onOpenChange={onDismiss}>
            <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
                <DialogHeader>
                    <DialogTitle>Session Timeout Warning</DialogTitle>
                    <DialogDescription>
                        You've been inactive for a while. Your session will expire in{' '}
                        <span className="font-semibold text-foreground">
                            {formatTime(secondsRemaining)}
                        </span>
                        .
                    </DialogDescription>
                </DialogHeader>

                <div className="mt-4 flex flex-col gap-3">
                    <Button onClick={onDismiss} className="w-full" variant="default">
                        Stay Logged In
                    </Button>
                    <Button
                        onClick={handleLogout}
                        className="w-full"
                        variant="destructive"
                    >
                        Log Out Now
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
