import assert from 'node:assert/strict';
import test from 'node:test';
import { createEventDraftStore } from './event-drafts.ts';

function fixture() {
    const values = new Map();
    const records = new Map();
    const storage = {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
        key: (index) => [...values.keys()][index] ?? null,
        get length() {
            return values.size;
        },
    };
    const images = {
        read: async (key) => records.get(key),
        write: async (record) => {
            records.set(record.key, record);
        },
        remove: async (key) => {
            records.delete(key);
        },
        removeSession: async () => {},
        prune: async () => {},
    };
    const session = { id: 'tab-one', active: true };
    const defaults = {
        form: {
            title: '',
            description: '',
            sports: [],
            culturals: [],
            banner_image: null,
        },
        declaredTeams: [],
        newTeamName: '',
        newTeamAvatar: null,
        rulesetSelection: null,
    };
    const open = async (scope = 'organization:1:1:event', options = {}) => {
        const store = createEventDraftStore({
            storage,
            images,
            session,
            defaults,
            scope,
            ...options,
        });
        await store.load();
        return store;
    };
    const snapshot = (title = 'Campus event') => ({
        ...structuredClone(defaults),
        form: { ...structuredClone(defaults.form), title },
    });
    return {
        values,
        records,
        storage,
        images,
        session,
        defaults,
        open,
        snapshot,
    };
}

test('untouched forms do not create drafts or image records', async () => {
    const f = fixture();
    const store = await f.open();
    store.save(f.defaults);
    await store.flush();
    assert.equal(f.values.size, 0);
    assert.equal(f.records.size, 0);
});

test('returning to a form requires a choice and cannot overwrite its draft with defaults', async () => {
    const f = fixture();
    const original = await f.open();
    const data = f.snapshot();
    data.form.sports = [{ sport_type: 'Chess', swiss: { rounds: 5 } }];
    data.form.schedule_days = [
        { date: '2026-12-01', start_time: '08:00', end_time: '12:00' },
    ];
    data.newTeamName = 'Unfinished team';
    data.rulesetSelection = 'custom';
    original.save(data);
    const restored = await f.open();
    assert.equal(restored.getSnapshot().pending.title, data.form.title);
    restored.save(f.defaults);
    assert.deepEqual(await restored.restore(), data);
});

test('banner and team files larger than web storage quotas are restored as Files', async () => {
    const f = fixture();
    const store = await f.open();
    const data = f.snapshot();
    data.form.banner_image = new File(
        [new Uint8Array(6 * 1024 * 1024)],
        'banner.jpg',
        { type: 'image/jpeg', lastModified: 1234 },
    );
    const avatar = new File(['team picture'], 'team.png', {
        type: 'image/png',
        lastModified: 5678,
    });
    data.declaredTeams = [{ name: 'Team A', avatar }];
    data.newTeamAvatar = avatar;
    store.save(data);
    await store.flush();
    assert.ok(f.storage.getItem(store.key).length < 1500);
    assert.equal(Object.keys(f.records.get(store.key).files).length, 2);
    const restored = await (await f.open()).restore();
    assert.ok(restored.form.banner_image instanceof File);
    assert.equal(restored.form.banner_image.size, 6 * 1024 * 1024);
    assert.equal(restored.form.banner_image.type, 'image/jpeg');
    assert.equal(restored.form.banner_image.name, 'banner.jpg');
    assert.equal(restored.form.banner_image.lastModified, 1234);
    assert.equal(await restored.declaredTeams[0].avatar.text(), 'team picture');
    assert.equal(restored.newTeamAvatar, restored.declaredTeams[0].avatar);
});

test('a returning page waits for an image write already in progress', async () => {
    const f = fixture();
    let release;
    const pending = new Promise((resolve) => {
        release = resolve;
    });
    const write = f.images.write;
    f.images.write = async (record) => {
        await pending;
        await write(record);
    };
    const store = await f.open();
    const data = f.snapshot();
    data.form.banner_image = new File(['image'], 'banner.png');
    store.save(data);
    const next = await f.open();
    const recovery = next.restore();
    release();
    assert.equal(await (await recovery).form.banner_image.text(), 'image');
});

test('successful submission clears metadata and queued images without resurrection', async () => {
    const f = fixture();
    let release;
    const pending = new Promise((resolve) => {
        release = resolve;
    });
    const write = f.images.write;
    f.images.write = async (record) => {
        await pending;
        await write(record);
    };
    const store = await f.open();
    const data = f.snapshot();
    data.form.banner_image = new File(['image'], 'banner.png');
    store.save(data);
    await Promise.resolve();
    const finished = store.finish();
    store.save(data);
    release();
    await finished;
    assert.equal(f.storage.getItem(store.key), null);
    assert.equal(f.records.size, 0);
    assert.equal((await f.open()).getSnapshot().pending, null);
});

test('discard deletes the old draft and permits saving a new one', async () => {
    const f = fixture();
    const store = await f.open();
    store.save(f.snapshot('Old'));
    await store.discard();
    assert.equal(f.storage.getItem(store.key), null);
    store.save(f.snapshot('New'));
    assert.equal((await f.open()).getSnapshot().pending.title, 'New');
});

test('user, workspace, creation flow, and tab scopes do not overwrite each other', async () => {
    const f = fixture();
    const scopes = [
        'organization:1:1:event',
        'organization:1:1:competition',
        'student:2:1:event',
        'student:2:3:event',
    ];
    const stores = [];
    for (const scope of scopes) {
        const store = await f.open(scope);
        store.save(f.snapshot(scope));
        stores.push(store);
    }
    const otherTab = await f.open(scopes[0], {
        session: { id: 'tab-two', active: true },
    });
    assert.equal(otherTab.getSnapshot().pending, null);
    await stores[0].finish();
    for (const scope of scopes.slice(1))
        assert.equal((await f.open(scope)).getSnapshot().pending.title, scope);
});

test('missing image cache preserves fields and reports the images to reselect', async () => {
    const f = fixture();
    const store = await f.open();
    const data = f.snapshot();
    data.form.banner_image = new File(['image'], 'banner.png');
    store.save(data);
    await store.flush();
    f.records.clear();
    const next = await f.open();
    const restored = await next.restore();
    assert.equal(restored.form.title, data.form.title);
    assert.equal(restored.form.banner_image, null);
    assert.match(next.getSnapshot().message, /select those images again/);
});

test('an image storage failure retains the text draft and reports incomplete recovery', async () => {
    const f = fixture();
    f.images.write = async () => {
        throw new Error('Quota exceeded');
    };
    const store = await f.open();
    const data = f.snapshot();
    data.form.banner_image = new File(['image'], 'banner.png');
    store.save(data);
    await store.flush();
    await Promise.resolve();
    assert.equal(store.getSnapshot().status, 'unavailable');
    assert.ok(f.storage.getItem(store.key));
    assert.equal(
        (await (await f.open()).restore()).form.title,
        data.form.title,
    );
});

test('blocked session storage never prevents normal form use', async () => {
    const f = fixture();
    const blocked = () => {
        throw new Error('Storage blocked');
    };
    const store = await f.open(undefined, {
        storage: {
            ...f.storage,
            getItem: blocked,
            setItem: blocked,
            removeItem: blocked,
        },
    });
    assert.equal(store.getSnapshot().ready, true);
    assert.doesNotThrow(() => store.save(f.snapshot()));
    assert.equal(store.getSnapshot().status, 'unavailable');
});

test('corrupt and incompatible metadata cannot populate a form', async () => {
    for (const raw of [
        '{broken',
        JSON.stringify({ version: 0 }),
        JSON.stringify({
            version: 1,
            savedAt: 1e30,
            title: 'broken',
            data: {},
        }),
    ]) {
        const f = fixture();
        const store = await f.open();
        f.storage.setItem(store.key, raw);
        const next = await f.open();
        assert.equal(next.getSnapshot().pending, null);
        assert.equal(next.getSnapshot().ready, true);
    }
    const f = fixture();
    const store = await f.open();
    f.storage.setItem(
        store.key,
        JSON.stringify({
            version: 1,
            savedAt: Date.now(),
            title: 'bad shape',
            data: { form: { title: 123 } },
        }),
    );
    const next = await f.open();
    assert.equal(await next.restore(), null);
    assert.equal(f.storage.getItem(store.key), null);
});

test('ended sessions cannot save or restore a draft', async () => {
    const f = fixture();
    const store = await f.open();
    store.save(f.snapshot());
    const next = await f.open();
    f.session.active = false;
    const before = f.storage.getItem(store.key);
    next.save(f.snapshot('Should not save'));
    assert.equal(await next.restore(), null);
    assert.equal(f.storage.getItem(store.key), before);
});

test('unchanged data does not trigger an autosave render loop', async () => {
    const f = fixture();
    const store = await f.open();
    let updates = 0;
    const unsubscribe = store.subscribe(() => {
        updates += 1;
    });
    store.save(f.snapshot());
    await store.flush();
    const savedUpdates = updates;
    store.save(f.snapshot());
    await store.flush();
    assert.equal(updates, savedUpdates);
    unsubscribe();
});
