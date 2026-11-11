import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Home, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

const ERRORS: Record<number, { title: string; description: string }> = {
    403: {
        title: 'Access restricted',
        description:
            'You don’t have permission to open this page. Contact your organization’s administrator if you need access.',
    },
    404: {
        title: 'Page not found',
        description:
            'This page may have moved, been removed, or the link may be incorrect.',
    },
    419: {
        title: 'Your session has expired',
        description:
            'Reload the page to continue, or sign in again. Your previous request has not been retried.',
    },
    429: {
        title: 'A little too many requests',
        description: 'Please wait a moment before trying again.',
    },
    500: {
        title: 'Something went wrong',
        description:
            'We couldn’t complete your request. Please try again in a moment.',
    },
    503: {
        title: 'We’ll be back shortly',
        description:
            'EventHub is temporarily unavailable. Please try again soon.',
    },
};

export default function ErrorPage({
    status,
    message,
    recovery_url,
    recovery_label,
    reload_url,
    login_url,
}: {
    status: number;
    message?: string | null;
    recovery_url: string;
    recovery_label: string;
    reload_url: string;
    login_url: string;
}) {
    const content = ERRORS[status] ?? ERRORS[500];
    return (
        <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background p-5 text-foreground sm:p-8">
            <Head title={content.title} />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-linear-to-b from-primary/10 to-transparent" />
            <section
                className="relative w-full max-w-xl rounded-2xl border border-border bg-card p-7 shadow-xl sm:p-10"
                aria-labelledby="error-title"
            >
                <Link
                    href={recovery_url}
                    className="mb-10 inline-flex items-center gap-3 text-sm font-semibold"
                >
                    <img src="/logo.png" alt="" className="size-9" /> CSPC
                    EventHub
                </Link>
                <div className="mb-5 flex items-center gap-3">
                    <span className="flex size-12 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                        <ShieldAlert className="size-6" />
                    </span>
                    <span className="text-sm font-semibold tracking-widest text-muted-foreground">
                        ERROR {status}
                    </span>
                </div>
                <h1
                    id="error-title"
                    className="text-2xl font-semibold tracking-tight sm:text-3xl"
                >
                    {content.title}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {message || content.description}
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                    <Button asChild>
                        <Link href={recovery_url}>
                            <Home className="size-4" />
                            {recovery_label}
                        </Link>
                    </Button>
                    {status === 419 ? (
                        <Button variant="outline" asChild>
                            <Link href={login_url}>
                                Sign in
                                <ArrowRight className="size-4" />
                            </Link>
                        </Button>
                    ) : null}
                    {[419, 500, 503].includes(status) && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => window.location.assign(reload_url)}
                        >
                            <RefreshCw className="size-4" />
                            Reload page
                        </Button>
                    )}
                </div>
            </section>
        </main>
    );
}
