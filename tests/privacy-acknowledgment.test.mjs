import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    createPrivacyAcknowledgment,
    PRIVACY_ACKNOWLEDGMENT_KEY,
} from '../resources/js/lib/privacy-acknowledgment.ts';

function memoryStorage() {
    const values = new Map();

    return {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
    };
}

test('an unacknowledged browser must see the current notice', () => {
    const acknowledgment = createPrivacyAcknowledgment(memoryStorage);

    assert.equal(acknowledgment.hasAcknowledged('v1'), false);
});

test('acknowledgment persists across page instances and only covers the current version', () => {
    const storage = memoryStorage();
    createPrivacyAcknowledgment(() => storage).acknowledge('v1');
    const nextPage = createPrivacyAcknowledgment(() => storage);

    assert.equal(storage.getItem(PRIVACY_ACKNOWLEDGMENT_KEY), 'v1');
    assert.equal(nextPage.hasAcknowledged('v1'), true);
    assert.equal(nextPage.hasAcknowledged('v2'), false);
    nextPage.acknowledge('v2');
    assert.equal(nextPage.hasAcknowledged('v2'), true);
    assert.equal(nextPage.hasAcknowledged('v1'), false);
});

test('clearing browser storage requires acknowledgment again', () => {
    const storage = memoryStorage();
    const acknowledgment = createPrivacyAcknowledgment(() => storage);
    acknowledgment.acknowledge('v1');
    storage.removeItem(PRIVACY_ACKNOWLEDGMENT_KEY);

    assert.equal(acknowledgment.hasAcknowledged('v1'), false);
});

test('blocked browser storage falls back to the application session', () => {
    const blockedStorage = () => {
        throw new Error('Storage is blocked');
    };
    const acknowledgment = createPrivacyAcknowledgment(blockedStorage);

    assert.equal(acknowledgment.hasAcknowledged('v1'), false);
    assert.doesNotThrow(() => acknowledgment.acknowledge('v1'));
    assert.equal(acknowledgment.hasAcknowledged('v1'), true);
    assert.equal(acknowledgment.hasAcknowledged('v2'), false);
    assert.equal(
        createPrivacyAcknowledgment(blockedStorage).hasAcknowledged('v1'),
        false,
    );
});

test('a write failure falls back even when reading storage succeeds', () => {
    const storage = {
        getItem: () => 'old-version',
        setItem: () => {
            throw new Error('Storage quota exceeded');
        },
    };
    const acknowledgment = createPrivacyAcknowledgment(() => storage);
    acknowledgment.acknowledge('v1');

    assert.equal(acknowledgment.hasAcknowledged('v1'), true);
    assert.equal(acknowledgment.hasAcknowledged('v2'), false);
});

test('creating the store during SSR does not access browser APIs', () => {
    let accesses = 0;
    createPrivacyAcknowledgment(() => {
        accesses += 1;
        throw new Error('No browser on server');
    });

    assert.equal(accesses, 0);
});

test('subscribers are notified on acknowledgment and can unsubscribe', () => {
    const acknowledgment = createPrivacyAcknowledgment(memoryStorage);
    let notifications = 0;
    const unsubscribe = acknowledgment.subscribe(() => {
        notifications += 1;
    });
    acknowledgment.acknowledge('v1');
    assert.equal(notifications, 1);
    unsubscribe();
    acknowledgment.acknowledge('v2');
    assert.equal(notifications, 1);
});
