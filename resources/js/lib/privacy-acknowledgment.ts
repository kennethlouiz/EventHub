export const PRIVACY_ACKNOWLEDGMENT_KEY =
    'eventhub_privacy_acknowledged_version';

type AcknowledgmentStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function createPrivacyAcknowledgment(
    getStorage: () => AcknowledgmentStorage,
) {
    let sessionVersion: string | null = null;
    const listeners = new Set<() => void>();

    return {
        hasAcknowledged(version: string): boolean {
            if (sessionVersion === version) {
                return true;
            }

            try {
                return (
                    getStorage().getItem(PRIVACY_ACKNOWLEDGMENT_KEY) === version
                );
            } catch {
                return false;
            }
        },
        acknowledge(version: string): void {
            try {
                getStorage().setItem(PRIVACY_ACKNOWLEDGMENT_KEY, version);
                sessionVersion = null;
            } catch {
                sessionVersion = version;
            }

            listeners.forEach((listener) => listener());
        },
        subscribe(listener: () => void): () => void {
            listeners.add(listener);

            return () => {
                listeners.delete(listener);
            };
        },
    };
}

export const privacyAcknowledgment = createPrivacyAcknowledgment(
    () => window.localStorage,
);
