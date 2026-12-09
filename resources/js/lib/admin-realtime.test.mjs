import assert from 'node:assert/strict';
import test from 'node:test';
import {
    adminLivePage,
    adminReloadProps,
    createAdminRefresh,
    parseAdminAttention,
    withAdminAttention,
} from './admin-realtime.ts';

function harness(t) {
    const timers = new Map();
    const reads = [];
    const reloads = [];
    let id = 0;
    const coordinator = createAdminRefresh({
        schedule(callback, delay) {
            const key = ++id;
            timers.set(key, { callback, delay });
            return () => timers.delete(key);
        },
        readCounts(signal) {
            return new Promise((resolve, reject) => {
                reads.push({ signal, resolve, reject });
                signal.addEventListener(
                    'abort',
                    () => reject(new Error('aborted')),
                    { once: true },
                );
            });
        },
        reloadPage(only, finish) {
            const reload = { only, finish, cancelled: false };
            reloads.push(reload);
            return () => {
                reload.cancelled = true;
                finish();
            };
        },
    });
    t.after(() => coordinator.dispose());
    return {
        coordinator,
        timers,
        reads,
        reloads,
        tick() {
            assert.ok(timers.size > 0, 'a refresh should be scheduled');
            const [key, timer] = timers.entries().next().value;
            timers.delete(key);
            timer.callback();
        },
    };
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('admin payloads require two finite nonnegative integer counts', () => {
    assert.deepEqual(
        parseAdminAttention({ pendingEvents: 2, pendingOrganizations: 3 }),
        {
            pendingEvents: 2,
            pendingOrganizations: 3,
        },
    );
    for (const value of [
        null,
        [],
        {},
        { pendingEvents: 1 },
        { pendingEvents: -1, pendingOrganizations: 0 },
        { pendingEvents: 0, pendingOrganizations: 1.5 },
        { pendingEvents: NaN, pendingOrganizations: 0 },
        { pendingEvents: 0, pendingOrganizations: '2' },
    ])
        assert.equal(parseAdminAttention(value), null);
});

test('badges use separate pending counts and leave navigation definitions unchanged', () => {
    const items = [
        { title: 'Organizations', href: '/admin/organizations' },
        { title: 'Events', href: '/admin/events' },
        { title: 'Events', href: '/organization/events' },
    ];
    const result = withAdminAttention(items, {
        pendingEvents: 2,
        pendingOrganizations: 1,
    });
    assert.equal(result[0].badge, 1);
    assert.equal(result[0].badgeLabel, '1 pending organization registration');
    assert.equal(result[1].badge, 2);
    assert.equal(result[1].badgeLabel, '2 events awaiting verification');
    assert.equal(result[2], items[2]);
    assert.equal(items[0].badge, undefined);
    assert.equal(
        withAdminAttention(items, {
            pendingEvents: 0,
            pendingOrganizations: 0,
        })[0].badge,
        0,
    );
});

test('only the two management pages reload table props and filters are never overwritten', () => {
    assert.equal(adminLivePage('admin/events'), 'events');
    assert.equal(adminLivePage('admin/organizations'), 'organizations');
    assert.equal(adminLivePage('admin/events/verification-show'), null);
    assert.equal(adminLivePage('student/events'), null);
    assert.deepEqual(adminReloadProps(null, true), []);
    assert.deepEqual(adminReloadProps('events', true), [
        'stats',
        'departmentCounts',
        'institutionalCount',
        'unassignedCount',
        'events',
    ]);
    assert.deepEqual(adminReloadProps('organizations', true), [
        'stats',
        'departmentCounts',
        'institutionalCount',
        'organizations',
        'pendingUpdateRequests',
    ]);
    assert.equal(
        adminReloadProps('organizations', false).includes('organizations'),
        false,
    );
    assert.equal(
        adminReloadProps('organizations', true).includes('filters'),
        false,
    );
});

test('bursts coalesce into one count request and one current-page reload after 300 ms', async (t) => {
    const h = harness(t);
    h.coordinator.setPage('organizations', false);
    for (let i = 0; i < 20; i++) h.coordinator.request();
    assert.equal(h.timers.size, 1);
    assert.equal([...h.timers.values()][0].delay, 300);
    h.tick();
    await settle();
    assert.equal(h.reads.length, 1);
    assert.equal(h.reloads.length, 1);
    assert.ok(h.reloads[0].only.includes('organizations'));
});

test('unrelated admin pages refresh counts without executing their page controllers', async (t) => {
    const h = harness(t);
    h.coordinator.request();
    h.tick();
    await settle();
    assert.equal(h.reads.length, 1);
    assert.equal(h.reloads.length, 0);
});

test('open dialogs keep counts and summaries live while deferring rows until close', async (t) => {
    const h = harness(t);
    h.coordinator.setPage('organizations', true);
    h.coordinator.request();
    h.tick();
    await settle();
    assert.equal(h.reads.length, 1);
    assert.deepEqual(h.reloads[0].only, [
        'stats',
        'departmentCounts',
        'institutionalCount',
    ]);
    h.reads[0].resolve();
    h.reloads[0].finish();
    await settle();
    assert.equal(
        h.timers.size,
        0,
        'blocked rows must not cause a busy reload loop',
    );
    h.coordinator.setPage('organizations', false);
    h.tick();
    await settle();
    assert.equal(h.reads.length, 1);
    assert.ok(h.reloads[1].only.includes('organizations'));
});

test('opening a dialog cancels an in-flight row reload and requests only safe summaries', async (t) => {
    const h = harness(t);
    h.coordinator.setPage('events', false);
    h.coordinator.request();
    h.tick();
    await settle();
    h.coordinator.setPage('events', true);
    assert.equal(h.reloads[0].cancelled, true);
    h.tick();
    assert.equal(h.reloads[1].only.includes('events'), false);
    h.reloads[0].finish(); // A late cancellation callback cannot release the new request.
    h.coordinator.request();
    assert.equal(h.timers.size, 0);
    h.reloads[1].finish();
    h.tick();
    assert.equal(h.reloads.length, 3);
    assert.equal(h.reloads[2].only.includes('events'), false);
});

test('new invalidations during a request queue one follow-up without overlapping lanes', async (t) => {
    const h = harness(t);
    h.coordinator.setPage('events', false);
    h.coordinator.request();
    h.tick();
    await settle();
    h.coordinator.request();
    h.coordinator.request();
    assert.equal(h.timers.size, 0);
    h.reads[0].resolve();
    h.reloads[0].finish();
    await settle();
    assert.equal(h.timers.size, 1);
    h.tick();
    await settle();
    assert.equal(h.reads.length, 2);
    assert.equal(h.reloads.length, 2);
});

test('hidden tabs and user visits defer work and resume the queued invalidation', async (t) => {
    const h = harness(t);
    h.coordinator.setPage('events', false);
    h.coordinator.request();
    h.coordinator.setPaused(true);
    assert.equal(h.timers.size, 0);
    h.coordinator.request();
    assert.equal(h.timers.size, 0);
    h.coordinator.setPaused(false);
    h.tick();
    await settle();
    assert.equal(h.reads.length, 1);
    assert.ok(h.reloads[0].only.includes('events'));
});

test('starting a user visit aborts background requests and safely retries after it finishes', async (t) => {
    const h = harness(t);
    h.coordinator.setPage('events', false);
    h.coordinator.request();
    h.tick();
    await settle();
    h.coordinator.setPaused(true);
    assert.equal(h.reads[0].signal.aborted, true);
    assert.equal(h.reloads[0].cancelled, true);
    await settle();
    assert.equal(h.timers.size, 0);
    h.coordinator.setPaused(false);
    h.tick();
    await settle();
    assert.equal(h.reads.length, 2);
    assert.equal(h.reloads.length, 2);
});

test('navigation discards old page work rather than fetching its rows on the next page', async (t) => {
    const h = harness(t);
    h.coordinator.setPage('organizations', false);
    h.coordinator.request();
    h.tick();
    await settle();
    h.coordinator.setPage(null, false);
    assert.equal(h.reloads[0].cancelled, true);
    h.reads[0].resolve();
    await settle();
    assert.equal(h.timers.size, 0);
    h.coordinator.request();
    h.tick();
    await settle();
    assert.equal(h.reloads.length, 1);
});

test('count failures wait for a new recovery trigger instead of looping indefinitely', async (t) => {
    const h = harness(t);
    h.coordinator.request();
    h.tick();
    await settle();
    h.reads[0].reject(new Error('network unavailable'));
    await settle();
    assert.equal(h.timers.size, 0);
    h.coordinator.request();
    h.tick();
    await settle();
    assert.equal(h.reads.length, 2);
});

test('unmount/logout cancels requests and timers and ignores all later triggers', async (t) => {
    const h = harness(t);
    h.coordinator.setPage('organizations', false);
    h.coordinator.request();
    h.tick();
    await settle();
    h.coordinator.request();
    h.coordinator.dispose();
    assert.equal(h.reads[0].signal.aborted, true);
    assert.equal(h.reloads[0].cancelled, true);
    h.coordinator.request();
    h.coordinator.setPaused(false);
    h.coordinator.setPage('events', false);
    await settle();
    assert.equal(h.timers.size, 0);
});
