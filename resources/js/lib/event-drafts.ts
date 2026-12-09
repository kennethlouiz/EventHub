/**
 * Browser-only creation recovery, separate from server-persisted events.
 *
 * Versioned JSON metadata lives in sessionStorage; File blobs live in IndexedDB.
 * Web Locks, where available, protect session ownership against copied-tab writes.
 * Stale image records are pruned after 24 hours, except protected sessions.
 * This is best-effort browser persistence, not an encrypted backup.
 */
export const EVENT_DRAFT_PREFIX = 'eventhub:creation-draft:';
export const EVENT_DRAFT_SESSION_KEY = 'eventhub:creation-draft-session';
export const EVENT_DRAFT_CACHE_AGE = 24 * 60 * 60 * 1000;

type DraftFile = {
    blob: Blob;
    name: string;
    type: string;
    lastModified: number;
};
export type DraftFiles = Record<string, DraftFile>;
export type DraftImageRecord = {
    key: string;
    sessionId: string;
    updatedAt: number;
    files: DraftFiles;
};
export type DraftImages = {
    read: (key: string) => Promise<DraftImageRecord | undefined>;
    write: (record: DraftImageRecord) => Promise<void>;
    remove: (key: string) => Promise<void>;
    removeSession: (sessionId: string) => Promise<void>;
    prune: (before: number, protectedSessions: Set<string>) => Promise<void>;
};
type DraftSession = {
    id: string;
    active: boolean;
    release?: () => void;
    pending?: Promise<void>;
};
type DraftStorage = Pick<
    Storage,
    'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'
>;
type DraftEnvelope = {
    version: number;
    savedAt: number;
    title: string;
    data: unknown;
};

export type EventDraftView = {
    ready: boolean;
    pending: { title: string; savedAt: number } | null;
    status: 'idle' | 'saving' | 'saved' | 'unavailable';
    savedAt: number | null;
    message: string | null;
};

export const INITIAL_DRAFT_VIEW: EventDraftView = {
    ready: false,
    pending: null,
    status: 'idle',
    savedAt: null,
    message: null,
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function compatible(value: unknown, template: unknown): boolean {
    if (template === null) {
        return (
            value === null ||
            typeof value === 'number' ||
            typeof value === 'string' ||
            value instanceof File
        );
    }
    if (Array.isArray(template)) {
        return (
            Array.isArray(value) &&
            value.every(
                (entry) =>
                    entry !== null &&
                    (typeof entry === 'string' ||
                        typeof entry === 'number' ||
                        isRecord(entry)),
            )
        );
    }
    if (isRecord(template)) {
        return (
            isRecord(value) &&
            Object.entries(template).every(
                ([key, entry]) => key in value && compatible(value[key], entry),
            )
        );
    }
    return typeof value === typeof template;
}

/** Replace Files with stable references; their blobs are persisted separately from JSON. */
function encode(
    data: unknown,
    ids: WeakMap<File, string>,
): { json: string; files: DraftFiles; signature: string } {
    const files: DraftFiles = {};
    const json = JSON.stringify(data, (_key, value: unknown) => {
        if (typeof File !== 'undefined' && value instanceof File) {
            let id = ids.get(value);
            if (!id) {
                id = crypto.randomUUID();
                ids.set(value, id);
            }
            files[id] = {
                blob: value,
                name: value.name,
                type: value.type,
                lastModified: value.lastModified,
            };
            return { __eventhubFile: id };
        }
        return value;
    });
    return { json, files, signature: Object.keys(files).sort().join(',') };
}

/** Rehydrate available Files; missing blobs become null and set the recovery warning flag. */
function decode(
    data: unknown,
    files: DraftFiles,
): { data: unknown; missing: boolean } {
    let missing = false;
    const restored = new Map<string, File>();
    const json = JSON.stringify(data);
    const result: unknown = JSON.parse(json, (_key, value: unknown) => {
        if (isRecord(value) && typeof value.__eventhubFile === 'string') {
            const id = value.__eventhubFile;
            const saved = files[id];
            if (!saved || !(saved.blob instanceof Blob)) {
                missing = true;
                return null;
            }
            if (!restored.has(id)) {
                restored.set(
                    id,
                    new File([saved.blob], saved.name, {
                        type: saved.type,
                        lastModified: saved.lastModified,
                    }),
                );
            }
            return restored.get(id);
        }
        return value;
    });
    return { data: result, missing };
}

/**
 * Own one session/workspace draft and serialize asynchronous file operations.
 *
 * Revisions prevent older writes from publishing a newer save's status. Pending
 * recovery must be accepted/discarded before normal autosave. finish permanently
 * ends this store; flush waits for queued work without guaranteeing durability
 * when browser storage fails.
 */
export function createEventDraftStore<T>({
    storage,
    images,
    session,
    scope,
    defaults,
    valid = () => true,
}: {
    storage: DraftStorage;
    images: DraftImages;
    session: DraftSession;
    scope: string;
    defaults: T;
    valid?: (value: T) => boolean;
}) {
    const key = `${EVENT_DRAFT_PREFIX}${session.id}:${scope}`;
    const listeners = new Set<() => void>();
    const ids = new WeakMap<File, string>();
    const baseline = encode(defaults, ids).json;
    let view = INITIAL_DRAFT_VIEW;
    let pending: DraftEnvelope | null = null;
    let signature: string | null = null;
    let filesSignature = '';
    let revision = 0;
    let finished = false;
    let queue: Promise<void> = session.pending ?? Promise.resolve();
    const schedule = (operation: () => Promise<void>) => {
        queue = Promise.allSettled([queue, session.pending]).then(operation);
        session.pending = queue;
    };
    const update = (patch: Partial<EventDraftView>) => {
        view = { ...view, ...patch };
        listeners.forEach((listener) => listener());
    };
    const remove = (permanent: boolean) => {
        finished = permanent;
        revision += 1;
        pending = null;
        signature = null;
        filesSignature = '';
        try {
            storage.removeItem(key);
        } catch {
            /* Recovery may already be unavailable. */
        }
        schedule(() => images.remove(key));
        update({
            pending: null,
            ready: true,
            savedAt: null,
            status: 'idle',
            message: null,
        });
        return queue.catch(() => {});
    };

    return {
        key,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        getSnapshot: () => view,
        async load(): Promise<void> {
            try {
                const raw = storage.getItem(key);
                if (raw) {
                    const saved: unknown = JSON.parse(raw);
                    if (
                        !isRecord(saved) ||
                        saved.version !== 1 ||
                        typeof saved.savedAt !== 'number' ||
                        !Number.isFinite(new Date(saved.savedAt).getTime()) ||
                        typeof saved.title !== 'string' ||
                        !isRecord(saved.data)
                    ) {
                        throw new Error('Invalid saved draft');
                    }
                    pending = saved as unknown as DraftEnvelope;
                    update({
                        pending: {
                            title: pending.title,
                            savedAt: pending.savedAt,
                        },
                    });
                }
                update({ ready: true });
            } catch {
                try {
                    storage.removeItem(key);
                } catch {
                    /* Storage is blocked. */
                }
                pending = null;
                update({
                    ready: true,
                    pending: null,
                    status: 'unavailable',
                    message:
                        'Saved work could not be read. You can continue with a new form.',
                });
            }
        },
        async restore(apply?: (data: T) => void): Promise<T | null> {
            if (!pending || !session.active) return null;
            const saved = pending;
            update({ ready: false });
            try {
                await queue.catch(() => {});
                let files: DraftFiles = {};
                try {
                    files = (await images.read(key))?.files ?? {};
                } catch {
                    /* Missing images are reported by the decoder. */
                }
                if (!session.active) return null;
                const result = decode(saved.data, files);
                if (
                    !compatible(result.data, defaults) ||
                    !valid(result.data as T)
                ) {
                    throw new Error('Incompatible saved draft');
                }
                const savedAt = saved.savedAt;
                apply?.(result.data as T);
                pending = null;
                update({
                    pending: null,
                    ready: true,
                    status: 'saved',
                    savedAt,
                    message: result.missing
                        ? 'Your fields were restored, but some images could not be recovered. Please select those images again.'
                        : null,
                });
                return result.data as T;
            } catch {
                await remove(false);
                update({
                    message:
                        'This saved draft could not be restored. Please start a new form.',
                });
                return null;
            }
        },
        discard: () => remove(false),
        finish: () => remove(true),
        save(data: T): void {
            if (finished || !session.active || !view.ready || pending) return;
            try {
                const encoded = encode(data, ids);
                if (encoded.json === signature) return;
                signature = encoded.json;
                if (encoded.json === baseline) {
                    if (storage.getItem(key)) void remove(false);
                    return;
                }
                const savedAt = Date.now();
                const title =
                    isRecord(data) &&
                    isRecord(data.form) &&
                    typeof data.form.title === 'string'
                        ? data.form.title
                        : '';
                storage.setItem(
                    key,
                    JSON.stringify({
                        version: 1,
                        savedAt,
                        title,
                        data: JSON.parse(encoded.json),
                    }),
                );
                const currentRevision = ++revision;
                if (encoded.signature !== filesSignature) {
                    filesSignature = encoded.signature;
                    update({ message: null });
                    const record = {
                        key,
                        sessionId: session.id,
                        updatedAt: savedAt,
                        files: encoded.files,
                    };
                    schedule(async () => {
                        if (session.active && !finished)
                            await images.write(record);
                    });
                }
                update({ status: 'saving', savedAt });
                void queue
                    .then(() => {
                        if (
                            currentRevision === revision &&
                            session.active &&
                            !finished
                        )
                            update({ status: 'saved' });
                    })
                    .catch(() => {
                        filesSignature = '';
                        if (
                            currentRevision === revision &&
                            session.active &&
                            !finished
                        )
                            update({
                                status: 'unavailable',
                                message:
                                    'Your fields are saved, but images could not be saved. Keep this page open or select the images again when restoring.',
                            });
                    });
            } catch {
                update({
                    status: 'unavailable',
                    message:
                        'Draft recovery is unavailable in this browser. Your form can still be submitted; leaving may lose your changes.',
                });
            }
        },
        flush: () => queue.catch(() => {}),
    };
}

let database: Promise<IDBDatabase> | null = null;
function openDatabase(): Promise<IDBDatabase> {
    if (!database) {
        database = new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open('eventhub-creation-drafts', 1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore('images', { keyPath: 'key' });
            };
            request.onsuccess = () => {
                request.result.onversionchange = () => {
                    request.result.close();
                    database = null;
                };
                resolve(request.result);
            };
            request.onerror = () => {
                database = null;
                reject(request.error);
            };
            request.onblocked = () => {
                database = null;
                reject(new Error('Draft image storage is blocked'));
            };
        }).catch((error) => {
            database = null;
            throw error;
        });
    }
    return database;
}

async function imageTransaction(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => void,
): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction('images', mode);
        transaction.oncomplete = () => resolve();
        transaction.onabort = () =>
            reject(
                transaction.error ?? new Error('Draft image storage failed'),
            );
        transaction.onerror = () => reject(transaction.error);
        operation(transaction.objectStore('images'));
    });
}

async function removeImagesWhere(
    predicate: (record: DraftImageRecord) => boolean,
): Promise<void> {
    return imageTransaction('readwrite', (store) => {
        const cursor = store.openCursor();
        cursor.onsuccess = () => {
            const entry = cursor.result;
            if (!entry) return;
            if (predicate(entry.value as DraftImageRecord)) entry.delete();
            entry.continue();
        };
    });
}

export const browserDraftImages: DraftImages = {
    async read(key) {
        let record: DraftImageRecord | undefined;
        await imageTransaction('readonly', (store) => {
            const request = store.get(key);
            request.onsuccess = () => {
                record = request.result as DraftImageRecord | undefined;
            };
        });
        return record;
    },
    write: (record) =>
        imageTransaction('readwrite', (store) => {
            store.put(record);
        }),
    remove: (key) =>
        imageTransaction('readwrite', (store) => {
            store.delete(key);
        }),
    removeSession: (id) =>
        removeImagesWhere((record) => record.sessionId === id),
    prune: (before, active) =>
        removeImagesWhere(
            (record) =>
                record.updatedAt < before && !active.has(record.sessionId),
        ),
};

let currentSession: DraftSession | null = null;
let sessionPromise: Promise<DraftSession> | null = null;
let sessionGeneration = 0;
const lockPrefix = 'eventhub:creation-draft-owner:';

function removeSessionMetadata(id: string): void {
    const prefix = `${EVENT_DRAFT_PREFIX}${id}:`;
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const key = sessionStorage.key(i);
        if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
    }
}

/** Acquire browser draft ownership and prune expired, unprotected image sessions. */
export function getEventDraftSession(): Promise<DraftSession> {
    if (!sessionPromise) {
        const generation = sessionGeneration;
        sessionPromise = (async () => {
            let id =
                sessionStorage.getItem(EVENT_DRAFT_SESSION_KEY) ||
                crypto.randomUUID();
            const session: DraftSession = { id, active: true };
            currentSession = session;
            if (navigator.locks) {
                const acquired = await new Promise<boolean>(
                    (resolve, reject) => {
                        void navigator.locks
                            .request(
                                `${lockPrefix}${id}`,
                                { ifAvailable: true },
                                async (lock) => {
                                    if (!lock) {
                                        resolve(false);
                                        return;
                                    }
                                    await new Promise<void>((release) => {
                                        session.release = release;
                                        resolve(true);
                                    });
                                },
                            )
                            .catch(reject);
                    },
                );
                if (!acquired) {
                    removeSessionMetadata(id);
                    id = crypto.randomUUID();
                    session.id = id;
                    void navigator.locks
                        .request(`${lockPrefix}${id}`, async () => {
                            await new Promise<void>((release) => {
                                session.release = release;
                                if (!session.active) release();
                            });
                        })
                        .catch(() => {});
                }
            }
            if (generation !== sessionGeneration || !session.active) {
                session.active = false;
                session.release?.();
                throw new Error('Draft session ended');
            }
            sessionStorage.setItem(EVENT_DRAFT_SESSION_KEY, id);
            const active = new Set([id]);
            try {
                const locks = await navigator.locks?.query();
                locks?.held?.forEach((lock) => {
                    if (lock.name?.startsWith(lockPrefix))
                        active.add(lock.name.slice(lockPrefix.length));
                });
            } catch {
                /* Cache cleanup is optional. */
            }
            void browserDraftImages
                .prune(Date.now() - EVENT_DRAFT_CACHE_AGE, active)
                .catch(() => {});
            return session;
        })();
    }
    return sessionPromise;
}

/**
 * Invalidate ownership immediately and queue image cleanup after pending writes.
 *
 * Releases the Web Lock and removes session metadata synchronously when possible.
 * IndexedDB cleanup is asynchronous and best-effort; this function does not wait.
 */
export function clearEventDraftSession(): void {
    sessionGeneration += 1;
    const pending = currentSession?.pending;
    let id = currentSession?.id;
    if (currentSession) {
        currentSession.active = false;
        currentSession.release?.();
    }
    try {
        id ??= sessionStorage.getItem(EVENT_DRAFT_SESSION_KEY) ?? undefined;
        if (id) removeSessionMetadata(id);
        sessionStorage.removeItem(EVENT_DRAFT_SESSION_KEY);
    } catch {
        /* Session storage may be unavailable. */
    }
    if (id) {
        const endedId = id;
        void Promise.resolve(pending)
            .catch(() => {})
            .then(() => browserDraftImages.removeSession(endedId))
            .catch(() => {});
    }
    currentSession = null;
    sessionPromise = null;
}
