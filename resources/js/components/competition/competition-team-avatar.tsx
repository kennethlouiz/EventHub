import { useEffect, useId, useState } from 'react';

import InputError from '@/components/input-error';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    TEAM_AVATAR_MAX_SIZE_MB,
    teamAvatarFileError,
} from '@/lib/team-avatar-upload';
import { cn } from '@/lib/utils';

export function CompetitionTeamAvatar({
    name,
    code,
    color,
    logoUrl,
    file,
    className,
}: {
    name: string;
    code?: string | null;
    color?: string | null;
    logoUrl?: string | null;
    file?: File | null;
    className?: string;
}) {
    const [preview, setPreview] = useState<{ file: File; url: string } | null>(
        null,
    );

    useEffect(() => {
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                setPreview({ file, url: reader.result });
            }
        };
        reader.readAsDataURL(file);

        return () => {
            reader.onload = null;
            if (reader.readyState === FileReader.LOADING) reader.abort();
        };
    }, [file]);

    const initials =
        code?.trim() ||
        name
            .trim()
            .split(/\s+/)
            .map((part) => part[0])
            .slice(0, 2)
            .join('') ||
        'T';
    const src = preview && preview.file === file ? preview.url : logoUrl;

    return (
        <Avatar
            className={cn('border', className)}
            style={color ? { borderColor: color } : undefined}
        >
            <AvatarImage
                src={src ?? undefined}
                alt=""
                className="object-cover"
            />
            <AvatarFallback
                aria-hidden="true"
                className="text-[10px] font-semibold uppercase"
            >
                {initials.slice(0, 4)}
            </AvatarFallback>
        </Avatar>
    );
}

export function CompetitionTeamAvatarInput({
    name,
    code,
    color,
    logoUrl,
    file,
    onFileChange,
    onRemove,
    disabled,
    error,
}: {
    name: string;
    code?: string | null;
    color?: string | null;
    logoUrl?: string | null;
    file: File | null;
    onFileChange: (file: File) => void;
    onRemove: () => void;
    disabled?: boolean;
    error?: string;
}) {
    const id = useId();
    const [selectionError, setSelectionError] = useState<string>();

    return (
        <div className="space-y-1.5">
            <Label htmlFor={id}>Team avatar</Label>
            <div className="flex flex-wrap items-center gap-2">
                <CompetitionTeamAvatar
                    name={name}
                    code={code}
                    color={color}
                    logoUrl={logoUrl}
                    file={file}
                    className="size-10"
                />
                <Input
                    id={id}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={disabled}
                    aria-describedby={`${id}-formats`}
                    className="min-w-0 flex-1"
                    onChange={(event) => {
                        const selected = event.currentTarget.files?.[0];
                        event.currentTarget.value = '';
                        if (!selected) return;
                        const error = teamAvatarFileError(selected);
                        if (error) {
                            setSelectionError(error);
                            return;
                        }
                        setSelectionError(undefined);
                        onFileChange(selected);
                    }}
                />
                {(file || logoUrl) && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={disabled}
                        onClick={() => {
                            setSelectionError(undefined);
                            onRemove();
                        }}
                    >
                        Remove avatar
                    </Button>
                )}
            </div>
            <p
                id={`${id}-formats`}
                className="text-xs break-all text-muted-foreground"
            >
                {file?.name ??
                    `PNG, JPEG, or WebP, up to ${TEAM_AVATAR_MAX_SIZE_MB} MB`}
            </p>
            <InputError role="alert" message={selectionError ?? error} />
        </div>
    );
}
