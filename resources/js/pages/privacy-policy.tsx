import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { AppearanceToggle } from '@/components/appearance-toggle';
import { PrivacyPolicyContent } from '@/components/privacy-policy-content';
import { privacyPolicy } from '@/config/privacy-policy';
import { home } from '@/routes';

export default function PrivacyPolicy() {
    const { privacy } = usePage().props;

    return (
        <div className="min-h-screen bg-background text-foreground">
            <Head title="Privacy Policy" />
            <header className="border-b">
                <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-4">
                    <Link
                        href={home()}
                        className="flex items-center gap-2 font-semibold text-primary"
                    >
                        <img
                            src="/logo.png"
                            alt=""
                            className="size-8 rounded object-contain"
                        />{' '}
                        EventHub
                    </Link>
                    <AppearanceToggle />
                </div>
            </header>
            <main className="mx-auto max-w-4xl space-y-8 px-5 py-10 sm:py-14">
                <Link
                    href={home()}
                    className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"
                >
                    <ArrowLeft aria-hidden="true" className="size-4" /> Back to
                    Home
                </Link>
                <div className="space-y-3 border-b pb-7">
                    <ShieldCheck
                        aria-hidden="true"
                        className="size-10 text-primary"
                    />
                    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                        Privacy Policy
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Last updated:{' '}
                        <time dateTime={privacyPolicy.version}>
                            {privacyPolicy.updatedAt}
                        </time>
                    </p>
                </div>
                <PrivacyPolicyContent
                    supportEmail={
                        privacy?.supportEmail ?? 'support@cspc.edu.ph'
                    }
                />
            </main>
        </div>
    );
}
