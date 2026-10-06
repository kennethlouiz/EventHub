import type { ResolvedComponent } from '@inertiajs/react';
import { createInertiaApp, router } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import '../css/app.css';
import { initializeTheme } from '@/hooks/use-appearance';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

const isProtectedPath = (pathname: string): boolean => {
    return /^\/(student|organization|admin|dashboard|settings|email)/.test(pathname);
};

// Prevent displaying cached protected pages when user presses back button after logout
if (typeof window !== 'undefined') {
    // Detect bfcache restoration and force immediate redirect to login if protected & not active
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) {
            if (isProtectedPath(window.location.pathname) && !sessionStorage.getItem('auth_active')) {
                window.location.replace('/login');
            } else {
                window.location.reload();
            }
        }
    });

    // Intercept popstate (browser back/forward button) to protected paths when logged out
    window.addEventListener('popstate', (event) => {
        if (isProtectedPath(window.location.pathname) && !sessionStorage.getItem('auth_active')) {
            event.stopImmediatePropagation();
            window.location.replace('/login');
        }
    });

    // Listen for multi-tab logout events
    window.addEventListener('storage', (event) => {
        if (event.key === 'eventhub_session_logged_out') {
            sessionStorage.clear();
            if (isProtectedPath(window.location.pathname)) {
                window.location.replace('/login');
            }
        }
    });
}

createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    resolve: async (name) => {
        const page = await resolvePageComponent<{ default: ResolvedComponent }>(
            `./pages/${name}.tsx`,
            import.meta.glob<{ default: ResolvedComponent }>('./pages/**/*.tsx'),
        );

        return page.default;
    },
    setup({ el, App, props }) {
        const root = createRoot(el);

        // Sync authentication flag on initial page load
        const authUser = (props.initialPage.props as { auth?: { user?: unknown } }).auth?.user;
        if (authUser) {
            sessionStorage.setItem('auth_active', '1');
        } else {
            sessionStorage.removeItem('auth_active');
        }

        root.render(
            <StrictMode>
                <App {...props} />
                <Toaster closeButton richColors position="top-right" />
            </StrictMode>,
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// Sync authentication flag on subsequent navigations
router.on('navigate', (event) => {
    const authUser = (event.detail.page.props as { auth?: { user?: unknown } }).auth?.user;
    if (authUser) {
        sessionStorage.setItem('auth_active', '1');
    } else {
        sessionStorage.removeItem('auth_active');
    }
});

// This will set light / dark mode on load...
initializeTheme();
