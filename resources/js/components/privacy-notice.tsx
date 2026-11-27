import { usePage } from '@inertiajs/react';
import {
    Check,
    Database,
    FileText,
    Info,
    Mail,
    Scale,
    ShieldCheck,
} from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { PrivacyPolicyContent } from '@/components/privacy-policy-content';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { privacyPolicy } from '@/config/privacy-policy';
import {
    privacyAcknowledgment,
    PRIVACY_ACKNOWLEDGMENT_KEY,
} from '@/lib/privacy-acknowledgment';
import { cn } from '@/lib/utils';
import { privacyPolicy as fullPolicy } from '@/routes';

const sectionIcons = [Database, Info, ShieldCheck, Scale, Mail];

function subscribe(onChange: () => void) {
    const unsubscribe = privacyAcknowledgment.subscribe(onChange);
    const handleStorage = (event: StorageEvent) => {
        if (event.key === PRIVACY_ACKNOWLEDGMENT_KEY || event.key === null) {
            onChange();
        }
    };

    window.addEventListener('storage', handleStorage);

    return () => {
        unsubscribe();
        window.removeEventListener('storage', handleStorage);
    };
}

function hasAcknowledged() {
    return privacyAcknowledgment.hasAcknowledged(privacyPolicy.version);
}

function getServerSnapshot() {
    return false;
}

export function PrivacyNotice() {
    const { privacy } = usePage().props;
    const acknowledged = useSyncExternalStore(
        subscribe,
        hasAcknowledged,
        getServerSnapshot,
    );
    const [activeSection, setActiveSection] = useState(
        privacyPolicy.sections[0].id,
    );
    const contentRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);

    return (
        <Dialog open={!acknowledged}>
            <DialogContent
                showCloseButton={false}
                className="flex h-[min(52rem,calc(100dvh-2rem))] max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-2xl border-primary/20 p-0 shadow-2xl sm:max-w-5xl md:flex-row"
                onEscapeKeyDown={(event) => event.preventDefault()}
                onInteractOutside={(event) => event.preventDefault()}
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    titleRef.current?.focus();
                }}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    document
                        .querySelector<HTMLElement>(
                            'input:not([type="hidden"]), header nav a[href], [data-privacy-policy-link]',
                        )
                        ?.focus({ preventScroll: true });
                }}
            >
                <aside className="flex shrink-0 flex-col border-b bg-muted/30 md:w-56 md:border-r md:border-b-0">
                    <div className="hidden items-center gap-2 px-5 py-7 md:flex">
                        <img
                            src="/logo.png"
                            alt=""
                            className="size-8 rounded object-contain"
                        />
                        <span className="font-bold tracking-tight text-primary">
                            EventHub
                        </span>
                    </div>
                    <nav
                        aria-label="Privacy notice sections"
                        className="flex gap-1 overflow-x-auto p-2 md:flex-col md:p-3"
                    >
                        {privacyPolicy.sections.map((section, index) => {
                            const Icon = sectionIcons[index];

                            return (
                                <button
                                    key={section.id}
                                    type="button"
                                    aria-current={
                                        activeSection === section.id
                                            ? 'location'
                                            : undefined
                                    }
                                    className={cn(
                                        'flex shrink-0 items-center gap-2 rounded-lg px-3 py-3 text-left text-xs font-medium transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:text-sm',
                                        activeSection === section.id
                                            ? 'bg-primary/10 text-primary'
                                            : 'text-muted-foreground',
                                    )}
                                    onClick={() => {
                                        setActiveSection(section.id);
                                        contentRef.current
                                            ?.querySelector(
                                                `#privacy-${section.id}`,
                                            )
                                            ?.scrollIntoView({
                                                block: 'start',
                                                behavior: 'instant',
                                            });
                                    }}
                                >
                                    <Icon
                                        aria-hidden="true"
                                        className="size-4 shrink-0"
                                    />
                                    {section.title}
                                </button>
                            );
                        })}
                    </nav>
                </aside>

                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <header className="flex shrink-0 items-center gap-3 border-b border-primary/15 px-5 py-4 sm:px-7 sm:py-6">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            <ShieldCheck
                                aria-hidden="true"
                                className="size-6"
                            />
                        </div>
                        <div className="space-y-1">
                            <DialogTitle
                                ref={titleRef}
                                tabIndex={-1}
                                className="text-xl leading-normal font-bold focus:outline-none sm:text-2xl"
                            >
                                Privacy Notice
                            </DialogTitle>
                            <DialogDescription>
                                How EventHub handles your information
                            </DialogDescription>
                        </div>
                    </header>

                    <div
                        ref={contentRef}
                        role="region"
                        aria-label="Privacy notice content"
                        tabIndex={0}
                        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset sm:px-7"
                        onScroll={() => {
                            const content = contentRef.current;
                            if (!content) {
                                return;
                            }

                            let current = privacyPolicy.sections[0].id;
                            for (const section of privacyPolicy.sections) {
                                const element = content.querySelector(
                                    `#privacy-${section.id}`,
                                );
                                if (
                                    element &&
                                    element.getBoundingClientRect().top <=
                                        content.getBoundingClientRect().top + 72
                                ) {
                                    current = section.id;
                                }
                            }
                            if (
                                content.scrollTop + content.clientHeight >=
                                content.scrollHeight - 2
                            ) {
                                current = privacyPolicy.sections.at(-1)!.id;
                            }
                            setActiveSection(current);
                        }}
                    >
                        <PrivacyPolicyContent
                            supportEmail={
                                privacy?.supportEmail ?? 'support@cspc.edu.ph'
                            }
                        />
                    </div>

                    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-5 py-4 sm:px-7">
                        <Button asChild variant="outline" className="gap-2">
                            <a
                                href={fullPolicy.url()}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Full privacy policy (opens in a new tab)"
                            >
                                <FileText
                                    aria-hidden="true"
                                    className="size-4"
                                />{' '}
                                Full policy
                            </a>
                        </Button>
                        <p className="order-last w-full text-center text-xs text-muted-foreground sm:order-none sm:w-auto">
                            Last updated:{' '}
                            <time
                                dateTime={privacyPolicy.version}
                                className="font-medium text-foreground"
                            >
                                {privacyPolicy.updatedAt}
                            </time>
                        </p>
                        <Button
                            className="gap-2"
                            onClick={() =>
                                privacyAcknowledgment.acknowledge(
                                    privacyPolicy.version,
                                )
                            }
                        >
                            <Check aria-hidden="true" className="size-4" /> I
                            Understand
                        </Button>
                    </footer>
                </div>
            </DialogContent>
        </Dialog>
    );
}
