import assert from 'node:assert/strict';
import test from 'node:test';

import {
    teamAvatarFileError,
    teamAvatarUploadError,
} from './team-avatar-upload.ts';

test('team avatars accept files above the old limit and up to ten megabytes', () => {
    for (const size of [
        2 * 1024 * 1024 + 1,
        5 * 1024 * 1024,
        10 * 1024 * 1024,
    ]) {
        assert.equal(teamAvatarFileError({ size }), undefined);
    }
});

test('team avatars reject files even one byte over ten megabytes', () => {
    assert.equal(
        teamAvatarFileError({ size: 10 * 1024 * 1024 + 1 }),
        'Choose an image 10 MB or smaller.',
    );
});

test('an HTML 413 response explains the server upload limit', async () => {
    const response = new Response(
        '<html><body>413 Request Entity Too Large</body></html>',
        { status: 413, headers: { 'Content-Type': 'text/html' } },
    );

    assert.equal(
        await teamAvatarUploadError(response),
        'The server rejected this upload because it is too large. Try a smaller image.',
    );
});

test('a JSON 413 response also explains the server upload limit', async () => {
    assert.equal(
        await teamAvatarUploadError(
            Response.json(
                { message: 'POST data is too large.' },
                { status: 413 },
            ),
        ),
        'The server rejected this upload because it is too large. Try a smaller image.',
    );
});

test('avatar and removal validation errors retain their actionable feedback', async () => {
    for (const field of ['avatar', 'remove_avatar']) {
        assert.equal(
            await teamAvatarUploadError(
                Response.json(
                    {
                        message: 'The given data was invalid.',
                        errors: {
                            [field]: ['Choose an image 10 MB or smaller.'],
                        },
                    },
                    { status: 422 },
                ),
            ),
            'Choose an image 10 MB or smaller.',
        );
    }
});

test('other failures preserve JSON messages and tolerate non-JSON error pages', async () => {
    assert.equal(
        await teamAvatarUploadError(
            Response.json(
                { message: 'Your session expired.' },
                { status: 419 },
            ),
        ),
        'Your session expired.',
    );
    assert.equal(
        await teamAvatarUploadError(
            new Response('Bad gateway', { status: 502 }),
        ),
        'Could not save the avatar. Please try again.',
    );
});
