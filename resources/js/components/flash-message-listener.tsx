import { usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { toast } from 'sonner';

const DEDUPE_MS = 1000;
const recentToasts = new Map<string, number>();

function showFlashToast(type: 'success' | 'error' | 'info' | 'warning', message: string): void {
    const key = `${type}:${message}`;
    const now = Date.now();
    const lastShown = recentToasts.get(key);

    if (lastShown !== undefined && now - lastShown < DEDUPE_MS) {
        return;
    }

    recentToasts.set(key, now);
    toast[type](message, { id: key });
}

export default function FlashMessageListener() {
    const { flash } = usePage().props;

    useEffect(() => {
        if (flash.success) {
            showFlashToast('success', flash.success);
        }

        if (flash.error) {
            showFlashToast('error', flash.error);
        }

        if (flash.info) {
            showFlashToast('info', flash.info);
        }

        if (flash.warning) {
            showFlashToast('warning', flash.warning);
        }
    }, [flash.success, flash.error, flash.info, flash.warning]);

    return null;
}
