import assert from 'node:assert/strict';
import test from 'node:test';

import {
    competitionCsrfHeaders,
    createCompetitionRefresh,
    createDeferredCancellation,
} from './competition-refresh.ts';

test('channel authorization prefers the current decoded XSRF cookie over a stale meta token', () => {
    assert.deepEqual(
        competitionCsrfHeaders(
            'theme=dark; XSRF-TOKEN=new%2Btoken%3D%3D; other=1',
            'old-session-token',
        ),
        {
            'X-XSRF-TOKEN': 'new+token==',
        },
    );
});

test('CSRF meta is a fallback for absent, empty, or malformed XSRF cookies', () => {
    for (const cookies of [
        'theme=dark',
        'XSRF-TOKEN=',
        'XSRF-TOKEN=%ZZ',
        'prefix-XSRF-TOKEN=wrong',
    ]) {
        assert.deepEqual(competitionCsrfHeaders(cookies, 'meta-token'), {
            'X-CSRF-TOKEN': 'meta-token',
        });
    }
    assert.deepEqual(competitionCsrfHeaders('', ''), {});
});

test('a deferred reload token is cancelled even when it arrives after editing started', () => {
    const cancellation = createDeferredCancellation();
    let cancelled = 0;
    cancellation.cancel();
    cancellation.register(() => cancelled++);
    cancellation.cancel();
    assert.equal(cancelled, 1);
});

function harness() {
    const timers = new Map();
    const reloads = [];
    const pending = [];
    let nextId = 0;
    const coordinator = createCompetitionRefresh({
        schedule(callback, delay) {
            const id = ++nextId;
            timers.set(id, { callback, delay });
            return () => timers.delete(id);
        },
        reload(finish, discardEdits) {
            reloads.push({ finish, discardEdits });
        },
        onPending(value) {
            pending.push(value);
        },
    });
    return {
        coordinator,
        timers,
        reloads,
        pending,
        tick() {
            const [id, timer] = timers.entries().next().value;
            timers.delete(id);
            timer.callback();
        },
    };
}

test('bursts of score notifications coalesce into one refresh after 300ms', () => {
    const h = harness();
    h.coordinator.request();
    h.coordinator.request();
    h.coordinator.request();
    assert.equal(h.timers.size, 1);
    assert.equal([...h.timers.values()][0].delay, 300);
    h.tick();
    assert.equal(h.reloads.length, 1);
    assert.equal(h.reloads[0].discardEdits, false);
    assert.equal(h.pending.at(-1), false);
});

test('updates during a refresh wait for its completion without cancelling it', () => {
    const h = harness();
    h.coordinator.request();
    h.tick();
    h.coordinator.request();
    h.coordinator.request();
    assert.equal(h.timers.size, 0);
    assert.equal(h.reloads.length, 1);
    h.reloads[0].finish();
    assert.equal(h.timers.size, 1);
    h.tick();
    assert.equal(h.reloads.length, 2);
});

test('notifications received during editing refresh only when editing finishes', () => {
    const h = harness();
    h.coordinator.setBlocked(true);
    h.coordinator.request();
    assert.equal(h.pending.at(-1), true);
    assert.equal(h.timers.size, 0);
    h.coordinator.setBlocked(false);
    h.tick();
    assert.equal(h.reloads.length, 1);
});

test('editing that starts during debounce also defers the queued refresh', () => {
    const h = harness();
    h.coordinator.request();
    h.coordinator.setBlocked(true);
    h.tick();
    assert.equal(h.reloads.length, 0);
    h.coordinator.setBlocked(false);
    h.tick();
    assert.equal(h.reloads.length, 1);
});

test('an explicit discard bypasses editing but never interrupts a form submission', () => {
    const h = harness();
    h.coordinator.setBlocked(true);
    h.coordinator.setVisiting(true);
    h.coordinator.refresh();
    assert.equal(h.timers.size, 0);
    h.coordinator.setVisiting(false);
    h.tick();
    assert.equal(h.reloads[0].discardEdits, true);
});

test('fallback and reconnect requests use the same protected refresh queue', () => {
    const h = harness();
    h.coordinator.setVisiting(true);
    h.coordinator.request();
    h.coordinator.request();
    assert.equal(h.timers.size, 0);
    h.coordinator.setVisiting(false);
    assert.equal(h.timers.size, 1);
    h.tick();
    assert.equal(h.reloads.length, 1);
});

test('disposing on navigation clears timers and ignores late events and callbacks', () => {
    const h = harness();
    h.coordinator.request();
    h.coordinator.dispose();
    assert.equal(h.timers.size, 0);
    h.coordinator.request();
    h.coordinator.refresh();
    assert.equal(h.timers.size, 0);
    assert.equal(h.reloads.length, 0);

    const inFlight = harness();
    inFlight.coordinator.request();
    inFlight.tick();
    inFlight.coordinator.request();
    inFlight.coordinator.dispose();
    inFlight.reloads[0].finish();
    assert.equal(inFlight.timers.size, 0);
});

test('starting an edit cancels only the active background reload and retries after editing', () => {
    const timers = [];
    let cancellationCount = 0;
    let reloadCount = 0;
    const coordinator = createCompetitionRefresh({
        onPending() {},
        schedule(callback) {
            timers.push(callback);
            return () => {};
        },
        reload(finish) {
            reloadCount++;
            return () => {
                cancellationCount++;
                finish();
            };
        },
    });
    coordinator.request();
    timers.shift()();
    coordinator.setBlocked(true);
    assert.equal(cancellationCount, 1);
    assert.equal(timers.length, 0);
    coordinator.setBlocked(false);
    timers.shift()();
    assert.equal(reloadCount, 2);
});
