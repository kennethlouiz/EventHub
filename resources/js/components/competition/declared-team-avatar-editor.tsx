import { useState } from 'react';
import type { FormEvent } from 'react';

import { updateAvatar } from '@/actions/App/Http/Controllers/Organization/CompetitionTeamController';
import type { DeclaredTeamItem } from '@/components/competition/competition-categories-modal';
import { CompetitionTeamAvatarInput } from '@/components/competition/competition-team-avatar';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { competitionCsrfHeaders } from '@/lib/competition-refresh';

export function DeclaredTeamAvatarEditor({
    eventId,
    team,
    onClose,
    onSaved,
}: {
    eventId: number;
    team: DeclaredTeamItem;
    onClose: () => void;
    onSaved: (team: DeclaredTeamItem) => void;
}) {
    const [file, setFile] = useState<File | null>(null);
    const [remove, setRemove] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string>();

    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        event.stopPropagation();
        if (saving || (!file && !remove)) return;

        const data = new FormData();
        data.append('_method', 'PATCH');
        if (file) data.append('avatar', file);
        if (remove) data.append('remove_avatar', '1');

        setSaving(true);
        setError(undefined);
        try {
            const response = await fetch(
                updateAvatar.url({ event: eventId, competitionTeam: team.id }),
                {
                    method: 'POST',
                    headers: {
                        Accept: 'application/json',
                        ...competitionCsrfHeaders(
                            document.cookie,
                            document.querySelector<HTMLMetaElement>(
                                'meta[name="csrf-token"]',
                            )?.content,
                        ),
                    },
                    body: data,
                },
            );
            if (!response.ok) {
                const failure = await response.json().catch(() => null);
                setError(
                    failure?.errors?.avatar?.[0] ??
                        failure?.errors?.remove_avatar?.[0] ??
                        failure?.message ??
                        'Could not save the avatar. Please try again.',
                );
                return;
            }
            const updatedTeam: DeclaredTeamItem = await response.json();
            onSaved(updatedTeam);
        } catch {
            setError('Could not save the avatar. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !saving) onClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Edit team avatar</DialogTitle>
                    <DialogDescription>{team.name}</DialogDescription>
                </DialogHeader>
                <form onSubmit={save} className="space-y-4">
                    <CompetitionTeamAvatarInput
                        name={team.name}
                        code={team.code}
                        color={team.color}
                        logoUrl={remove ? null : team.logo_url}
                        file={file}
                        onFileChange={(image) => {
                            setFile(image);
                            setRemove(false);
                            setError(undefined);
                        }}
                        onRemove={() => {
                            setFile(null);
                            setRemove(!!team.logo_url);
                            setError(undefined);
                        }}
                        disabled={saving}
                        error={error}
                    />
                    {remove && (
                        <p className="text-sm text-muted-foreground">
                            The saved avatar will be removed when you save.
                        </p>
                    )}
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            disabled={saving}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={saving || (!file && !remove)}
                        >
                            {saving ? 'Saving…' : 'Save avatar'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
