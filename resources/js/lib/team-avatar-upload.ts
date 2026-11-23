export const TEAM_AVATAR_MAX_SIZE_MB = 10;

export function teamAvatarFileError(
    file: Pick<File, 'size'>,
): string | undefined {
    if (file.size > TEAM_AVATAR_MAX_SIZE_MB * 1024 * 1024) {
        return `Choose an image ${TEAM_AVATAR_MAX_SIZE_MB} MB or smaller.`;
    }
}

export async function teamAvatarUploadError(
    response: Response,
): Promise<string> {
    if (response.status === 413) {
        return 'The server rejected this upload because it is too large. Try a smaller image.';
    }

    const failure = await response.json().catch(() => null);

    return (
        failure?.errors?.avatar?.[0] ??
        failure?.errors?.remove_avatar?.[0] ??
        failure?.message ??
        'Could not save the avatar. Please try again.'
    );
}
