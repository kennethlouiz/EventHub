import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import * as realtime from './admin-realtime.ts';
import * as refresh from './competition-refresh.ts';

const require = createRequire(import.meta.url);
const settle = () => new Promise((resolve) => setImmediate(resolve));

function browser(t) {
    const originals = new Map();
    const timeouts = new Map();
    const intervals = new Map();
    const listeners = { window: new Map(), document: new Map() };
    const connections = [];
    const cleanups = [];
    const requests = [];
    const counts = { pendingEvents: 0, pendingOrganizations: 0 };
    let networkError = false;
    let attentionStatus = 200;
    let sequence = 0;
    function install(key, value) {
        originals.set(key, globalThis[key]);
        globalThis[key] = value;
    }
    function events(target) {
        return {
            addEventListener(name, callback) {
                if (!target.has(name)) target.set(name, new Set());
                target.get(name).add(callback);
            },
            removeEventListener(name, callback) {
                target.get(name)?.delete(callback);
            },
        };
    }
    install('window', events(listeners.window));
    install('document', {
        ...events(listeners.document),
        visibilityState: 'visible',
        cookie: 'XSRF-TOKEN=current%2Bcsrf',
        querySelector: () => ({ content: 'old-csrf' }),
    });
    install('setTimeout', (callback, delay) => {
        const id = ++sequence;
        timeouts.set(id, { callback, delay });
        return id;
    });
    install('clearTimeout', (id) => timeouts.delete(id));
    install('setInterval', (callback, delay) => {
        const id = ++sequence;
        intervals.set(id, { callback, delay });
        return id;
    });
    install('clearInterval', (id) => intervals.delete(id));
    install('fetch', async (url, options) => {
        requests.push({ url, options });
        if (networkError) throw new Error('offline');
        const status = url === '/admin/attention' ? attentionStatus : 200;
        return {
            ok: status >= 200 && status < 300,
            status,
            redirected: false,
            json: async () =>
                url === '/admin/attention'
                    ? { ...counts }
                    : { auth: 'signed-channel' },
        };
    });
    class FakeEcho {
        constructor(options) {
            this.options = options;
            this.disconnected = false;
            this.callbacks = new Map();
            this.connector = {
                pusher: {
                    connection: {
                        bind: (name, callback) =>
                            this.callbacks.set(name, callback),
                    },
                },
            };
            connections.push(this);
        }
        private(name) {
            this.channelName = name;
            this.handlers = new Map();
            const channel = {
                listen: (event, callback) => {
                    this.handlers.set(event, callback);
                    return channel;
                },
                subscribed: (callback) => {
                    queueMicrotask(callback);
                    return channel;
                },
                error: (callback) => {
                    this.onError = callback;
                    return channel;
                },
            };
            return channel;
        }
        disconnect() {
            this.disconnected = true;
        }
    }

    t.after(() => {
        cleanups.forEach((cleanup) => cleanup());
        for (const [key, value] of originals) {
            if (value === undefined) delete globalThis[key];
            else globalThis[key] = value;
        }
    });

    function session({
        role = 'admin',
        id = 1,
        component = 'admin/organizations',
        enabled = true,
    } = {}) {
        const slots = [];
        const pending = { layout: [], effect: [] };
        const routerEvents = new Map();
        const reloads = [];
        let cursor = 0;
        let blocked = false;
        const page = {
            component,
            props: {
                auth: { user: { id, role } },
                adminAttention: { pendingEvents: 0, pendingOrganizations: 0 },
                realtime: {
                    enabled,
                    key: 'public-key',
                    host: 'localhost',
                    port: 8081,
                    scheme: 'http',
                    authEndpoint: '/broadcasting/auth',
                },
            },
        };
        function effect(kind, callback, deps) {
            const index = cursor++;
            const old = slots[index];
            if (!old || deps.some((value, i) => value !== old.deps[i])) {
                pending[kind].push(() => {
                    old?.cleanup?.();
                    slots[index] = { deps, cleanup: callback() };
                });
            }
        }
        const react = {
            createContext: (value) => ({ Provider: 'AdminContext', value }),
            useContext: (context) => context.value,
            useRef(initial) {
                const index = cursor++;
                return (slots[index] ??= { current: initial });
            },
            useState(initial) {
                const index = cursor++;
                if (!(index in slots)) slots[index] = initial;
                return [
                    slots[index],
                    (value) => {
                        slots[index] =
                            typeof value === 'function'
                                ? value(slots[index])
                                : value;
                    },
                ];
            },
            useLayoutEffect: (callback, deps) =>
                effect('layout', callback, deps),
            useEffect: (callback, deps) => effect('effect', callback, deps),
        };
        const router = {
            on(name, callback) {
                if (!routerEvents.has(name)) routerEvents.set(name, new Set());
                routerEvents.get(name).add(callback);
                return () => routerEvents.get(name)?.delete(callback);
            },
            reload(options) {
                const record = { ...options, cancelled: false };
                reloads.push(record);
                queueMicrotask(() => {
                    options.onCancelToken({
                        cancel: () => {
                            record.cancelled = true;
                            options.onFinish();
                        },
                    });
                    options.onFinish();
                });
            },
        };
        const sourceRequire = (name) => {
            if (name === 'react') return react;
            if (name === '@inertiajs/react')
                return { router, usePage: () => page };
            if (name === '@/lib/admin-realtime') return realtime;
            if (name === '@/lib/competition-refresh') return refresh;
            if (name === '@/routes/admin')
                return { attention: { url: () => '/admin/attention' } };
            if (name === 'laravel-echo')
                return { __esModule: true, default: FakeEcho };
            if (name === 'pusher-js')
                return { __esModule: true, default: class Pusher {} };
            return require(name);
        };
        const compiled = ts.transpileModule(
            readFileSync(
                new URL(
                    '../components/admin-realtime-provider.tsx',
                    import.meta.url,
                ),
                'utf8',
            ),
            {
                compilerOptions: {
                    jsx: ts.JsxEmit.ReactJSX,
                    module: ts.ModuleKind.CommonJS,
                    esModuleInterop: true,
                },
            },
        ).outputText;
        const module = { exports: {} };
        new Function('require', 'module', 'exports', compiled)(
            sourceRequire,
            module,
            module.exports,
        );
        const cleanup = () => slots.forEach((slot) => slot?.cleanup?.());
        cleanups.push(cleanup);
        return {
            page,
            reloads,
            cleanup,
            render(nextBlocked = blocked) {
                blocked = nextBlocked;
                cursor = 0;
                const tree = module.exports.AdminRealtimeProvider({
                    children: 'content',
                    blocked,
                });
                for (const kind of ['layout', 'effect']) {
                    pending[kind].splice(0).forEach((run) => run());
                }
                return tree.props.value;
            },
            emit(name, detail) {
                routerEvents
                    .get(name)
                    ?.forEach((callback) => callback({ detail }));
            },
            listenerCount() {
                return [...routerEvents.values()].reduce(
                    (sum, entries) => sum + entries.size,
                    0,
                );
            },
        };
    }

    return {
        counts,
        requests,
        connections,
        intervals,
        timeouts,
        session,
        setNetworkError(value) {
            networkError = value;
        },
        setAttentionStatus(value) {
            attentionStatus = value;
        },
        emit(target, name) {
            listeners[target].get(name)?.forEach((callback) => callback());
        },
        broadcast() {
            connections
                .filter((connection) => !connection.disconnected)
                .forEach((connection) =>
                    connection.handlers.get('.AdminOverviewUpdated')?.({
                        refresh: true,
                    }),
                );
        },
        poll() {
            [...intervals.values()].forEach(({ callback }) => callback());
        },
        async flush() {
            await settle();
            const queued = [...timeouts.entries()];
            queued.forEach(([id, { callback }]) => {
                timeouts.delete(id);
                callback();
            });
            await settle();
        },
    };
}

test('two admin sessions receive organization/event changes without page refreshes', async (t) => {
    const b = browser(t);
    const organizations = b.session({ id: 1 });
    const events = b.session({ id: 2, component: 'admin/events' });
    organizations.render();
    events.render();
    await b.flush();
    assert.equal(b.connections.length, 2);
    assert.ok(
        b.connections.every(
            (connection) => connection.channelName === 'admin.overview',
        ),
    );

    b.counts.pendingOrganizations = 1;
    b.counts.pendingEvents = 2;
    b.broadcast();
    await b.flush();
    assert.deepEqual(organizations.render(), b.counts);
    assert.deepEqual(events.render(), b.counts);
    assert.ok(organizations.reloads.at(-1).only.includes('organizations'));
    assert.ok(events.reloads.at(-1).only.includes('events'));
    assert.equal(organizations.reloads.at(-1).only.includes('filters'), false);
    assert.equal(organizations.reloads.at(-1).async, true);
});

test('non-admin layouts never poll counts or subscribe to the admin channel', async (t) => {
    const b = browser(t);
    for (const role of ['student', 'organization']) {
        const session = b.session({ role });
        assert.equal(session.render(), null);
    }
    await b.flush();
    assert.equal(b.connections.length, 0);
    assert.equal(b.requests.length, 0);
    assert.equal(b.intervals.size, 0);
});

test('broadcast auth uses current CSRF cookie and cleanup disconnects all resources', async (t) => {
    const b = browser(t);
    const admin = b.session();
    admin.render();
    await b.flush();
    let result;
    b.connections[0].options
        .authorizer({ name: 'private-admin.overview' })
        .authorize('socket-id', (error, data) => {
            result = { error, data };
        });
    await settle();
    assert.equal(result.error, null);
    const auth = b.requests.find(
        (request) => request.url === '/broadcasting/auth',
    );
    assert.equal(auth.options.headers['X-XSRF-TOKEN'], 'current+csrf');
    assert.equal(auth.options.credentials, 'same-origin');
    admin.cleanup();
    assert.equal(b.connections[0].disconnected, true);
    assert.equal(b.intervals.size, 0);
    assert.equal(b.timeouts.size, 0);
    assert.equal(admin.listenerCount(), 0);
    assert.equal(auth.options.signal.aborted, true);
});

test('polling recovery runs every 15 seconds without Reverb and pauses while hidden', async (t) => {
    const b = browser(t);
    const admin = b.session({ enabled: false });
    admin.render();
    await b.flush();
    assert.equal([...b.intervals.values()][0].delay, 15000);
    b.counts.pendingOrganizations = 3;
    document.visibilityState = 'hidden';
    b.emit('document', 'visibilitychange');
    b.poll();
    await b.flush();
    assert.equal(admin.render().pendingOrganizations, 0);
    document.visibilityState = 'visible';
    b.emit('document', 'visibilitychange');
    await b.flush();
    assert.equal(admin.render().pendingOrganizations, 3);
    assert.equal(b.connections.length, 0);
});

test('connected recovery skips alternate ticks and focuses immediately queue a refresh', async (t) => {
    const b = browser(t);
    const admin = b.session({ component: 'admin/settings' });
    admin.render();
    await b.flush();
    const count = b.requests.length;
    b.poll();
    await b.flush();
    assert.equal(b.requests.length, count);
    b.poll();
    await b.flush();
    assert.equal(b.requests.length, count + 1);
    assert.equal(
        admin.reloads.length,
        0,
        'settings controller must not reload',
    );
    b.emit('window', 'focus');
    await b.flush();
    assert.equal(b.requests.length, count + 2);
});

test('dialog editing preserves rows and POST visits defer background work', async (t) => {
    const b = browser(t);
    const admin = b.session();
    admin.render(true);
    await b.flush();
    assert.equal(admin.reloads.at(-1).only.includes('organizations'), false);
    const visit = { async: false, method: 'patch' };
    admin.emit('start', { visit });
    b.counts.pendingOrganizations = 5;
    b.broadcast();
    await b.flush();
    assert.equal(admin.render().pendingOrganizations, 0);
    admin.emit('finish', { visit: { ...visit } });
    await b.flush();
    assert.equal(admin.render().pendingOrganizations, 5);
    assert.equal(admin.reloads.at(-1).only.includes('organizations'), false);
    admin.render(false);
    await b.flush();
    assert.ok(admin.reloads.at(-1).only.includes('organizations'));
});

test('overlapping foreground visits resume only after both finish', async (t) => {
    const b = browser(t);
    const admin = b.session();
    admin.render();
    await b.flush();
    admin.emit('start', { visit: { async: false, method: 'get' } });
    admin.emit('start', { visit: { async: true, method: 'patch' } });
    b.counts.pendingOrganizations = 6;
    b.broadcast();
    admin.emit('finish', { visit: { async: false, method: 'get' } });
    await b.flush();
    assert.equal(admin.render().pendingOrganizations, 0);
    admin.emit('finish', { visit: { async: true, method: 'get' } });
    await b.flush();
    assert.equal(admin.render().pendingOrganizations, 0);
    admin.emit('finish', { visit: { async: true, method: 'patch' } });
    await b.flush();
    assert.equal(admin.render().pendingOrganizations, 6);
});

test('revoked admin access clears counts and stops subscriptions and polling', async (t) => {
    const b = browser(t);
    const admin = b.session();
    b.counts.pendingOrganizations = 2;
    admin.render();
    await b.flush();
    assert.equal(admin.render().pendingOrganizations, 2);
    b.setAttentionStatus(403);
    b.emit('window', 'focus');
    await b.flush();
    assert.deepEqual(admin.render(), {
        pendingEvents: 0,
        pendingOrganizations: 0,
    });
    assert.equal(b.connections[0].disconnected, true);
    assert.equal(b.intervals.size, 0);
    assert.equal(admin.listenerCount(), 0);
    const requestCount = b.requests.length;
    b.emit('window', 'online');
    b.broadcast();
    b.poll();
    await b.flush();
    assert.equal(b.requests.length, requestCount);
});

test('network failure retains good counts and online recovery catches up', async (t) => {
    const b = browser(t);
    const admin = b.session({ enabled: false });
    admin.render();
    await b.flush();
    b.setNetworkError(true);
    b.counts.pendingEvents = 4;
    b.poll();
    await b.flush();
    assert.equal(admin.render().pendingEvents, 0);
    b.setNetworkError(false);
    b.emit('window', 'online');
    await b.flush();
    assert.equal(admin.render().pendingEvents, 4);
    admin.emit('navigate', { page: { props: { auth: { user: null } } } });
    assert.equal(b.intervals.size, 0);
    assert.equal(admin.listenerCount(), 0);
});
