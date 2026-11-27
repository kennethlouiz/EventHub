import { Link, usePage } from '@inertiajs/react';
import {
    Award,
    BarChart3,
    Calendar,
    ClipboardList,
    QrCode,
    Trophy,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AppearanceToggle } from '@/components/appearance-toggle';
import FlashMessageListener from '@/components/flash-message-listener';
import { PrivacyNotice } from '@/components/privacy-notice';
import { PrivacyPolicyLink } from '@/components/privacy-policy-link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { dashboard, login, register, home } from '@/routes';

interface LandingStats {
    activeOrganizations: number;
    eventsHosted: number;
    students: number;
}

interface FeatureItem {
    title: string;
    description: string;
    icon: LucideIcon;
    iconClassName: string;
}

const FEATURES: FeatureItem[] = [
    {
        title: 'Easy Scheduling',
        description:
            'Create single or multi-day events with venue conflict checks, department eligibility rules, and an interactive campus calendar.',
        icon: Calendar,
        iconClassName: 'text-blue-500',
    },
    {
        title: 'Custom Registration & Receipts',
        description:
            'Build multi-section registration forms, manage capacities and fee exemptions, and issue customizable digital receipts.',
        icon: ClipboardList,
        iconClassName: 'text-indigo-500',
    },
    {
        title: 'QR Attendance',
        description:
            'Seamless session-based QR check-ins with late cutoff tracking, live scanning, and exportable attendance rosters.',
        icon: QrCode,
        iconClassName: 'text-green-500',
    },
    {
        title: 'Evaluations & Reports',
        description:
            'Collect post-event feedback through custom evaluation forms and export engagement analytics in CSV or PDF.',
        icon: BarChart3,
        iconClassName: 'text-cyan-500',
    },
    {
        title: 'E-Certificates',
        description:
            'Design custom certificate templates so eligible students can download PNGs and organizers can bulk-export PDFs.',
        icon: Award,
        iconClassName: 'text-orange-500',
    },
    {
        title: 'Competitions',
        description:
            'Run Competition events, using templated format or free-form',
        icon: Trophy,
        iconClassName: 'text-amber-500',
    },
];

function formatStatCount(count: number): string {
    return `${new Intl.NumberFormat('en-US').format(count)}+`;
}

export default function Welcome({
    canRegister = true,
    stats = {
        activeOrganizations: 0,
        eventsHosted: 0,
        students: 0,
    },
}: {
    canRegister?: boolean;
    stats?: LandingStats;
}) {
    const { auth } = usePage().props;

    const statItems = [
        {
            label: 'Active Orgs',
            value: formatStatCount(stats.activeOrganizations),
        },
        {
            label: 'Events Hosted',
            value: formatStatCount(stats.eventsHosted),
        },
        {
            label: 'Students',
            value: formatStatCount(stats.students),
        },
    ];

    return (
        <div className="min-h-screen bg-background">
            <FlashMessageListener />
            <PrivacyNotice />
            {/* <Head title="Welcome to EventHub" /> */}

            {/* Navigation */}
            <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md border-border/50 transition-all">
                <div className="flex h-16 w-full items-center justify-between px-3 sm:px-8 lg:px-20 gap-2">
                    <Link href={home()} className="flex items-center gap-2 hover:opacity-80 transition-opacity shrink-0">
                        <img src="/logo.png" alt="CSPC EventHub" className="h-8 w-8 rounded object-contain shrink-0" />
                        <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">EventHub</span>
                    </Link>

                    <nav className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                        <AppearanceToggle className="shrink-0 size-8 sm:size-9" />
                        {auth.user ? (
                            <Link href={dashboard()}>
                                <Button variant="default" className="font-semibold rounded-full px-4 sm:px-6 h-8 sm:h-9 text-xs sm:text-sm shadow-md hover:shadow-lg transition-all duration-300">
                                    Dashboard
                                </Button>
                            </Link>
                        ) : (
                            <>
                                <Link href={login()}>
                                    <Button variant="outline" className="font-semibold border border-primary/20 bg-background/50 backdrop-blur-xs text-primary hover:border-primary hover:bg-primary/5 rounded-full px-3 sm:px-6 h-8 sm:h-9 text-xs sm:text-sm transition-all duration-300">
                                        Log in
                                    </Button>
                                </Link>
                                {canRegister && (
                                    <Link href={register()}>
                                        <Button variant="default" className="font-semibold bg-primary hover:bg-primary/90 text-primary-foreground rounded-full px-3.5 sm:px-7 h-8 sm:h-9 text-xs sm:text-sm shadow-md shadow-primary/20 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all duration-300">
                                            Register
                                        </Button>
                                    </Link>
                                )}
                            </>
                        )}
                    </nav>
                </div>
            </header>

            <main>
                {/* Hero Section */}
                <section className="relative flex min-h-[calc(100svh-4rem)] items-center overflow-hidden bg-slate-50 py-10 sm:block sm:min-h-0 sm:py-24 lg:py-40 dark:bg-slate-950/20">
                    {/* Background Image with Overlay */}
                    <div className="absolute inset-0 z-0">
                        <img
                            src="/cspc-bg.jpg"
                            alt="CSPC Background"
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-background/95 via-background/80 to-background/95 md:from-background/85 md:via-background/50 md:to-background/85" />
                    </div>

                    <div className="container mx-auto px-4 relative z-10 text-center">
                        <h1 className="text-3xl sm:text-5xl lg:text-7xl font-extrabold tracking-tight mb-4 sm:mb-6 leading-tight">
                            Manage and Discover <br className="hidden sm:inline" />
                            <span className="text-primary bg-clip-text text-transparent bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 dark:from-blue-400 dark:via-indigo-400 dark:to-violet-400">
                                Campus Events
                            </span>{' '}
                            with Ease
                        </h1>
                        <p className="mx-auto max-w-2xl text-sm sm:text-lg md:text-xl text-muted-foreground/90 font-medium leading-relaxed">
                            The Event Management Platform for Camarines Sur Polytechnic Colleges - Student Organizations. Join thousands of students and organizations
                            in hosting, registering, and documenting campus activities.
                        </p>
                    </div>
                </section>

                {/* Features section */}
                <section className="py-20 container mx-auto px-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {FEATURES.map(({ title, description, icon: Icon, iconClassName }) => (
                            <FeatureCard
                                key={title}
                                icon={<Icon className={`h-10 w-10 ${iconClassName}`} />}
                                title={title}
                                description={description}
                            />
                        ))}
                    </div>
                </section>

                {/* Stats / Proof section */}
                <section className="bg-primary text-primary-foreground py-16">
                    <div className="container mx-auto px-4 flex flex-wrap justify-around text-center gap-8">
                        {statItems.map((item) => (
                            <div key={item.label}>
                                <div className="text-4xl font-bold mb-2">
                                    {item.value}
                                </div>
                                <div className="text-primary-foreground/80 uppercase text-sm tracking-widest">
                                    {item.label}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            </main>

            <footer className="border-t py-12 bg-slate-50 dark:bg-slate-950/50">
                <div className="container mx-auto px-4 text-center">
                    <div className="flex items-center justify-center gap-2 mb-4">
                        <img src="/logo.png" alt="CSPC EventHub Logo" className="h-6 w-6 opacity-80" />
                        <span className="font-semibold text-muted-foreground">CSPC EventHub</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                        &copy; {new Date().getFullYear()} Team Entity Explorers. All rights reserved.
                    </p>
                    <div className="mt-4">
                        <PrivacyPolicyLink />
                    </div>
                </div>
            </footer>
        </div>
    );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
    return (
        <Card className="h-full border-none shadow-md hover:shadow-xl transition-shadow bg-card/50 backdrop-blur">
            <CardContent className="pt-8">
                <div className="mb-4">{icon}</div>
                <h3 className="text-xl font-bold mb-2">{title}</h3>
                <p className="text-muted-foreground leading-relaxed">{description}</p>
            </CardContent>
        </Card>
    );
}
