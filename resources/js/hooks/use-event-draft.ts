import { router, usePage } from '@inertiajs/react';
import {
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import {
    browserDraftImages,
    createEventDraftStore,
    getEventDraftSession,
    INITIAL_DRAFT_VIEW,
} from '@/lib/event-drafts';
import type { EventDraftView } from '@/lib/event-drafts';
import type { EventFormData } from '@/lib/event-form-sections';

export type CreationDraft = { form: EventFormData };
export type DraftRecoveryState = EventDraftView & {
    restore: () => Promise<void>;
    discard: () => Promise<void>;
    finish: () => Promise<void>;
};

const emptySubscribe = () => () => {};
const serverSnapshot = () => INITIAL_DRAFT_VIEW;

function validCreationDraft(snapshot: CreationDraft): boolean {
    const { form } = snapshot;
    return (
        (form.banner_image === null || form.banner_image instanceof File) &&
        form.sports.every(
            (entry) =>
                typeof entry.sport_type === 'string' &&
                Array.isArray(entry.tie_breakers) &&
                Array.isArray(entry.schedule_venues),
        ) &&
        form.culturals.every(
            (entry) =>
                typeof entry.cultural_type === 'string' &&
                (entry.rubrics === undefined ||
                    (Array.isArray(entry.rubrics) &&
                        entry.rubrics.every(
                            (rubric) =>
                                rubric !== null &&
                                typeof rubric.name === 'string' &&
                                typeof rubric.weight === 'string',
                        ))),
        )
    );
}

/**
 * Recover creation drafts scoped to the actor, organization workspace and kind.
 *
 * Browser session metadata and IndexedDB files are coordinated by event-drafts.
 * SSR returns an empty view; browser storage failures leave submission usable.
 * Restore may recover data without missing images. Call finish after successful
 * submission to prevent a completed form from being offered as a draft.
 *
 * onRestore receives recovered data or cloned defaults when discarding.
 * Effects flush pending writes on navigation/pagehide and remove their listeners.
 */
export function useEventDraft<T extends CreationDraft>(
    kind: 'event' | 'competition',
    snapshot: T,
    onRestore: (data: T) => void,
    validate?: (data: T) => boolean,
): DraftRecoveryState {
    const { auth } = usePage().props;
    const organizationId =
        auth.user?.role === 'organization' ? auth.user.id : auth.workspace?.id;
    const scope = `${auth.user?.role}:${auth.user?.id}:${organizationId}:${kind}`;
    const [defaults] = useState<T>(() => structuredClone(snapshot));
    const [handle, setHandle] = useState<{
        scope: string;
        store: ReturnType<typeof createEventDraftStore<T>>;
    } | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const restoreCallback = useRef(onRestore);
    const validateCallback = useRef(validate);
    const store = handle?.scope === scope ? handle.store : null;
    const fallback = useMemo(
        () =>
            failure
                ? {
                      ...INITIAL_DRAFT_VIEW,
                      ready: true,
                      status: 'unavailable' as const,
                      message: failure,
                  }
                : INITIAL_DRAFT_VIEW,
        [failure],
    );
    const view = useSyncExternalStore(
        store?.subscribe ?? emptySubscribe,
        store?.getSnapshot ?? (() => fallback),
        serverSnapshot,
    );

    useLayoutEffect(() => {
        restoreCallback.current = onRestore;
        validateCallback.current = validate;
    });

    useEffect(() => {
        let mounted = true;
        void getEventDraftSession()
            .then(async (session) => {
                if (!organizationId || !auth.user?.id)
                    throw new Error('No organization workspace');
                const next = createEventDraftStore({
                    storage: window.sessionStorage,
                    images: browserDraftImages,
                    session,
                    scope,
                    defaults,
                    valid: (data) =>
                        validCreationDraft(data) &&
                        (validateCallback.current?.(data) ?? true),
                });
                await next.load();
                if (mounted) setHandle({ scope, store: next });
            })
            .catch(() => {
                if (mounted)
                    setFailure(
                        'Draft recovery is unavailable in this browser. You can still submit your form, but leaving may lose your work.',
                    );
            });
        return () => {
            mounted = false;
        };
    }, [scope, organizationId, auth.user?.id, defaults]);

    useLayoutEffect(() => {
        store?.save(snapshot);
    }, [store, snapshot]);

    useEffect(() => {
        if (!store) return;
        const flush = () => {
            void store.flush();
        };
        const beforeUnload = (event: BeforeUnloadEvent) => {
            if (store.getSnapshot().status === 'saving') {
                event.preventDefault();
                event.returnValue = '';
            }
        };
        const unsubscribe = router.on('before', flush);
        window.addEventListener('pagehide', flush);
        window.addEventListener('beforeunload', beforeUnload);
        return () => {
            unsubscribe();
            window.removeEventListener('pagehide', flush);
            window.removeEventListener('beforeunload', beforeUnload);
        };
    }, [store]);

    return {
        ...view,
        restore: async () => {
            await store?.restore((data) => restoreCallback.current(data));
        },
        discard: async () => {
            restoreCallback.current(structuredClone(defaults));
            await store?.discard();
        },
        finish: async () => {
            await store?.finish();
        },
    };
}
