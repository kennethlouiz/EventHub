import type { AdminAttention } from '@/lib/admin-realtime';
import type { Auth } from '@/types/auth';

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            privacy: { supportEmail: string } | null;
            auth: Auth;
            flash: {
                success: string | null;
                error: string | null;
                info: string | null;
                warning: string | null;
            };
            adminAttention?: AdminAttention | null;
            sidebarOpen: boolean;
            inactivityTimeoutMinutes?: number;
            inactivityWarningSeconds?: number;
            inactivityWarningMinutes?: number;
            [key: string]: unknown;
        };
    }
}
