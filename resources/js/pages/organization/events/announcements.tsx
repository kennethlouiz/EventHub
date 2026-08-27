import { Head, router, useForm } from '@inertiajs/react';
import { format } from 'date-fns';
import { Megaphone, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
    destroy as destroyAnnouncement,
    index as announcementsIndex,
    store as storeAnnouncement,
    update as updateAnnouncement,
} from '@/actions/App/Http/Controllers/Organization/EventAnnouncementController';
import {
    index as eventsIndex,
    show,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import type {
    AnnouncementResource,
    BreadcrumbItem,
    EventResource,
} from '@/types';

interface AnnouncementsPageProps {
    event: { data: EventResource };
}

interface AnnouncementFormData {
    title: string;
    body: string;
}

function formatPostedAt(iso: string | null | undefined): string {
    if (!iso) {
        return '';
    }

    return format(new Date(iso), "MMM d, yyyy 'at' h:mm a");
}

export default function AnnouncementsPage({
    event: eventProp,
}: AnnouncementsPageProps) {
    const event = eventProp.data;
    const announcements = event.announcements ?? [];

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'Announcements', href: announcementsIndex.url(event.id) },
    ];

    const { data, setData, post, processing, errors, reset } =
        useForm<AnnouncementFormData>({
            title: '',
            body: '',
        });

    const [editing, setEditing] = useState<AnnouncementResource | null>(null);
    const [editData, setEditData] = useState<{ title: string; body: string }>({
        title: '',
        body: '',
    });
    const [editErrors, setEditErrors] = useState<
        Partial<Record<'title' | 'body', string>>
    >({});
    const [deleting, setDeleting] = useState<AnnouncementResource | null>(null);

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();

        post(storeAnnouncement.url(event.id), {
            preserveScroll: true,
            onSuccess: () => reset(),
        });
    };

    const openEdit = (announcement: AnnouncementResource) => {
        setEditing(announcement);
        setEditData({ title: announcement.title, body: announcement.body });
        setEditErrors({});
    };

    const submitEdit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!editing) {
            return;
        }

        router.patch(updateAnnouncement.url([event.id, editing.id]), editData, {
            preserveScroll: true,
            onSuccess: () => setEditing(null),
            onError: (errors) => setEditErrors(errors),
        });
    };

    const confirmDelete = () => {
        if (!deleting) {
            return;
        }

        router.delete(destroyAnnouncement.url([event.id, deleting.id]), {
            preserveScroll: true,
            onFinish: () => setDeleting(null),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · Announcements`} />
            <EventWorkspaceLayout event={event}>
                <div className="space-y-6">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <h3 className="text-lg font-semibold tracking-tight">
                                Announcements
                            </h3>
                            <Badge variant="outline">
                                {announcements.length}
                            </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                            Post updates that students see on this event&apos;s
                            details — schedule changes, reminders, and other
                            notices.
                        </p>
                    </div>

                    <form
                        onSubmit={submitCreate}
                        className="space-y-4 rounded-xl border border-border/70 bg-card p-4 md:p-5"
                    >
                        <div className="flex items-center gap-2 text-sm font-medium">
                            <Megaphone className="size-4 text-primary" />
                            New announcement
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="announcement-title">Title</Label>
                            <Input
                                id="announcement-title"
                                value={data.title}
                                onChange={(e) =>
                                    setData('title', e.target.value)
                                }
                                placeholder="e.g. Venue change for tomorrow"
                                maxLength={150}
                            />
                            <InputError message={errors.title} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="announcement-body">Message</Label>
                            <Textarea
                                id="announcement-body"
                                value={data.body}
                                onChange={(e) =>
                                    setData('body', e.target.value)
                                }
                                placeholder="Write the details students need to know..."
                                rows={4}
                                maxLength={2000}
                            />
                            <InputError message={errors.body} />
                        </div>
                        <div className="flex justify-end">
                            <Button type="submit" disabled={processing}>
                                <Plus className="mr-1 h-4 w-4" />
                                {processing
                                    ? 'Posting...'
                                    : 'Post announcement'}
                            </Button>
                        </div>
                    </form>

                    {announcements.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-border/70 px-6 py-12 text-center">
                            <Megaphone className="mx-auto size-8 text-muted-foreground" />
                            <p className="mt-3 text-sm text-muted-foreground">
                                No announcements yet. Post your first update
                                above.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {announcements.map((announcement) => (
                                <article
                                    key={announcement.id}
                                    className="space-y-3 rounded-xl border border-border/70 bg-card p-4 md:p-5"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0 space-y-1">
                                            <h4 className="font-semibold">
                                                {announcement.title}
                                            </h4>
                                            <p className="text-xs text-muted-foreground">
                                                Posted{' '}
                                                {formatPostedAt(
                                                    announcement.created_at,
                                                )}
                                                {announcement.updated_at !==
                                                    announcement.created_at &&
                                                    ' · edited'}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() =>
                                                    openEdit(announcement)
                                                }
                                            >
                                                <Pencil className="mr-1 h-4 w-4" />
                                                Edit
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="text-destructive"
                                                onClick={() =>
                                                    setDeleting(announcement)
                                                }
                                            >
                                                <Trash2 className="mr-1 h-4 w-4" />
                                                Delete
                                            </Button>
                                        </div>
                                    </div>
                                    <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                                        {announcement.body}
                                    </p>
                                </article>
                            ))}
                        </div>
                    )}
                </div>
            </EventWorkspaceLayout>

            <Dialog
                open={editing !== null}
                onOpenChange={(open) => !open && setEditing(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit announcement</DialogTitle>
                        <DialogDescription>
                            Update the details students will see.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEdit} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="edit-announcement-title">
                                Title
                            </Label>
                            <Input
                                id="edit-announcement-title"
                                value={editData.title}
                                onChange={(e) =>
                                    setEditData((current) => ({
                                        ...current,
                                        title: e.target.value,
                                    }))
                                }
                                maxLength={150}
                            />
                            <InputError message={editErrors.title} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="edit-announcement-body">
                                Message
                            </Label>
                            <Textarea
                                id="edit-announcement-body"
                                value={editData.body}
                                onChange={(e) =>
                                    setEditData((current) => ({
                                        ...current,
                                        body: e.target.value,
                                    }))
                                }
                                rows={4}
                                maxLength={2000}
                            />
                            <InputError message={editErrors.body} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditing(null)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={processing}>
                                Save changes
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete announcement</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete &quot;
                            {deleting?.title}&quot;? Students will no longer see
                            it on this event.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setDeleting(null)}
                        >
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={confirmDelete}>
                            Delete Announcement
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
