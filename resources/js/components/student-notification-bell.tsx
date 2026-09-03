import { router, usePage } from '@inertiajs/react';
import { Bell, Check, CheckCircle2, Megaphone, ScanLine } from 'lucide-react';
import { useState } from 'react';

import {
    markAllAsRead as markAllNotificationsAsRead,
    markAsRead as markNotificationAsRead,
} from '@/actions/App/Http/Controllers/Student/NotificationController';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { StudentNotification, StudentNotifications } from '@/types';

export function StudentNotificationBell() {
    const { props } = usePage();
    const notifications = props.studentNotifications as StudentNotifications | null;
    const [open, setOpen] = useState(false);

    if (!notifications) {
        return null;
    }

    const markAsRead = (notification: StudentNotification) => {
        if (notification.read_at) {
            return;
        }

        router.post(markNotificationAsRead.url(notification.id), {}, {
            preserveScroll: true,
            preserveState: true,
        });
    };

    const markAllAsRead = () => {
        router.post(markAllNotificationsAsRead.url(), {}, {
            preserveScroll: true,
            preserveState: true,
        });
    };

    return (
        <>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="relative h-9 w-9"
                aria-label="Open notifications"
                onClick={() => setOpen(true)}
            >
                <Bell className="h-5 w-5" />
                {notifications.unread_count > 0 && (
                    <span className="absolute top-1 right-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                        {notifications.unread_count > 99 ? '99+' : notifications.unread_count}
                    </span>
                )}
            </Button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-h-[min(680px,calc(100vh-2rem))] overflow-hidden sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>Notifications</DialogTitle>
                        <DialogDescription>
                            Updates from events you are registered for.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="-mx-2 max-h-[min(480px,calc(100vh-12rem))] space-y-2 overflow-y-auto px-2">
                        {notifications.data.length === 0 ? (
                            <div className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
                                <Bell className="size-8" />
                                <p className="font-medium">You are all caught up.</p>
                                <p className="text-sm">New event updates will appear here.</p>
                            </div>
                        ) : (
                            notifications.data.map((notification) => (
                                <article
                                    key={notification.id}
                                    className={`rounded-lg border p-4 ${notification.read_at ? 'bg-background' : 'border-primary/40 bg-primary/5'}`}
                                    onClick={() => markAsRead(notification)}
                                >
                                    <div className="flex gap-3">
                                        <div className="mt-0.5 rounded-full bg-primary/10 p-2 text-primary">
                                            {notification.type === 'attendance_opened' ? (
                                                <ScanLine className="size-4" />
                                            ) : notification.type === 'registration_status' ? (
                                                <CheckCircle2 className="size-4" />
                                            ) : (
                                                <Megaphone className="size-4" />
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex items-start justify-between gap-3">
                                                <h3 className="font-semibold">{notification.title}</h3>
                                                {!notification.read_at && <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                                            </div>
                                            <p className="text-xs font-medium text-muted-foreground">{notification.event_title}</p>
                                            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{notification.body}</p>
                                            <div className="flex items-center justify-between gap-3 pt-2 text-xs text-muted-foreground">
                                                <time dateTime={notification.created_at}>{new Date(notification.created_at).toLocaleString()}</time>
                                                <a className="font-semibold text-primary hover:underline" href={notification.event_url} onClick={(event) => event.stopPropagation()}>
                                                    View event
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                </article>
                            ))
                        )}
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={markAllAsRead} disabled={notifications.unread_count === 0}>
                            <Check className="mr-2 size-4" />
                            Mark all as read
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
