import { Head } from '@inertiajs/react';
import {
    Award,
    BookOpen,
    Building2,
    CalendarDays,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Copy,
    GraduationCap,
    HelpCircle,
    Lightbulb,
    ListOrdered,
    Mail,
    QrCode,
    Receipt,
    Search,
    ShieldCheck,
    Sparkles,
    Trophy,
    Users,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { index as help } from '@/actions/App/Http/Controllers/HelpController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { getRoleLabel } from '@/config/navigation';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, UserRole } from '@/types';

export type FaqItem = {
    category: string;
    question: string;
    answer: string;
    steps?: string[];
    tip?: string;
};

export type FaqGroup = {
    category: string;
    items: FaqItem[];
};

interface HelpPageProps {
    role: UserRole;
    faqs: FaqItem[];
    support_email: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Help & Support', href: help() },
];

function groupFaqs(faqs: FaqItem[]): FaqGroup[] {
    const groups: FaqGroup[] = [];

    for (const faq of faqs) {
        const existing = groups.find((group) => group.category === faq.category);

        if (existing) {
            existing.items.push(faq);
        } else {
            groups.push({ category: faq.category, items: [faq] });
        }
    }

    return groups;
}

export default function Help({ role, faqs, support_email }: HelpPageProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
    const [copiedEmail, setCopiedEmail] = useState(false);

    const query = searchQuery.trim().toLowerCase();

    // Collect all available unique categories
    const categories = useMemo(() => {
        const set = new Set<string>();
        for (const item of faqs) {
            set.add(item.category);
        }
        return Array.from(set);
    }, [faqs]);

    // Filter FAQs based on search query and category filter
    const filteredFaqs = useMemo(() => {
        return faqs.filter((faq) => {
            const matchesCategory =
                selectedCategory === 'all' || faq.category === selectedCategory;

            if (!matchesCategory) {
                return false;
            }

            if (query === '') {
                return true;
            }

            const stepsHaystack = faq.steps ? faq.steps.join(' ') : '';
            const tipHaystack = faq.tip || '';
            const haystack = `${faq.category} ${faq.question} ${faq.answer} ${stepsHaystack} ${tipHaystack}`.toLowerCase();

            return haystack.includes(query);
        });
    }, [faqs, selectedCategory, query]);

    const groups = useMemo(() => groupFaqs(filteredFaqs), [filteredFaqs]);

    // Check if an item is open
    const isItemOpen = (question: string) => {
        // If user searched or explicitly set, respect openItems
        if (openItems[question] !== undefined) {
            return openItems[question];
        }
        // Auto-expand if searching with a query
        if (query !== '') {
            return true;
        }
        return false;
    };

    const toggleItem = (question: string) => {
        setOpenItems((prev) => ({
            ...prev,
            [question]: !isItemOpen(question),
        }));
    };

    const expandAll = () => {
        const updated: Record<string, boolean> = {};
        for (const faq of filteredFaqs) {
            updated[faq.question] = true;
        }
        setOpenItems(updated);
    };

    const collapseAll = () => {
        const updated: Record<string, boolean> = {};
        for (const faq of filteredFaqs) {
            updated[faq.question] = false;
        }
        setOpenItems(updated);
    };

    const copySupportEmail = async () => {
        try {
            await navigator.clipboard.writeText(support_email);
            setCopiedEmail(true);
            setTimeout(() => setCopiedEmail(false), 2500);
        } catch {
            // Clipboard fallback
        }
    };

    // Role-specific config and quick topics
    const roleConfig = useMemo(() => {
        switch (role) {
            case 'admin':
                return {
                    badge: 'System Administrator',
                    title: 'Administrator Help & Support',
                    description:
                        'Step-by-step operating procedures for managing organizations, user accounts, campus events, and platform configurations.',
                    icon: ShieldCheck,
                    quickCards: [
                        {
                            title: 'Organizations',
                            description: 'Review and approve campus organizations',
                            category: 'Organizations',
                            icon: Building2,
                        },
                        {
                            title: 'User Management',
                            description: 'Manage student, org, and admin accounts',
                            category: 'Users',
                            icon: Users,
                        },
                        {
                            title: 'Platform Settings',
                            description: 'Configure academic term & event rules',
                            category: 'Settings',
                            icon: BookOpen,
                        },
                        {
                            title: 'Calendar & Venues',
                            description: 'Inspect event calendar & resolve conflicts',
                            category: 'Calendar',
                            icon: CalendarDays,
                        },
                    ],
                };
            case 'organization':
                return {
                    badge: 'Organization Officer Portal',
                    title: 'Organization Help & Support',
                    description:
                        'Comprehensive step-by-step guides for creating campus events, running QR attendance, designing certificates, and managing tournaments.',
                    icon: Building2,
                    quickCards: [
                        {
                            title: 'Create Events',
                            description: 'Set up schedules, venues, and banners',
                            category: 'Events',
                            icon: CalendarDays,
                        },
                        {
                            title: 'QR Attendance',
                            description: 'Launch check-in scanner sessions',
                            category: 'Attendance',
                            icon: QrCode,
                        },
                        {
                            title: 'Issue Certificates',
                            description: 'Configure dynamic certificate templates',
                            category: 'Certificates',
                            icon: Award,
                        },
                        {
                            title: 'Sports & Cultural',
                            description: 'Organize brackets, fixtures, and scores',
                            category: 'Sports',
                            icon: Trophy,
                        },
                    ],
                };
            case 'student':
            default:
                return {
                    badge: 'Student Portal Guide',
                    title: 'Student Help & Support',
                    description:
                        'Clear step-by-step instructions for finding campus events, QR check-in, claiming certificates, submitting evaluations, and viewing receipts.',
                    icon: GraduationCap,
                    quickCards: [
                        {
                            title: 'Browse & Register',
                            description: 'Find campus activities and secure slots',
                            category: 'Events',
                            icon: CalendarDays,
                        },
                        {
                            title: 'Attendance QR',
                            description: 'Check in with your personal QR code',
                            category: 'Attendance',
                            icon: QrCode,
                        },
                        {
                            title: 'Certificates',
                            description: 'Evaluate events and download certificates',
                            category: 'Certificates',
                            icon: Award,
                        },
                        {
                            title: 'Payment Receipts',
                            description: 'View and print official payment receipts',
                            category: 'Receipts',
                            icon: Receipt,
                        },
                    ],
                };
        }
    }, [role]);

    const RoleIcon = roleConfig.icon;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Help & Support" />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col space-y-8 p-4 md:p-8">
                {/* Hero Header */}
                <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-muted/40 p-6 md:p-8 shadow-xs">
                    <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                        <div className="space-y-3">
                            <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="gap-1.5 font-medium">
                                    <RoleIcon className="size-3.5 text-primary" />
                                    {roleConfig.badge}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                    Role: {getRoleLabel(role)}
                                </span>
                            </div>

                            <h1 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
                                {roleConfig.title}
                            </h1>

                            <p className="max-w-2xl text-sm text-muted-foreground leading-relaxed">
                                {roleConfig.description}
                            </p>
                        </div>

                        {/* Search Bar */}
                        <div className="relative w-full shrink-0 md:w-80">
                            <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                            <Input
                                placeholder="Search guides, steps, topics..."
                                className="pl-9 pr-9 bg-background/80"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    aria-label="Clear search"
                                >
                                    <X className="size-4" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Quick Jump Cards */}
                    <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {roleConfig.quickCards.map((card) => {
                            const CardIcon = card.icon;
                            const isSelected = selectedCategory === card.category;

                            return (
                                <button
                                    key={card.title}
                                    type="button"
                                    onClick={() => {
                                        setSelectedCategory(
                                            isSelected ? 'all' : card.category,
                                        );
                                        setSearchQuery('');
                                    }}
                                    className={`group flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all hover:border-primary/50 hover:bg-muted/50 ${
                                        isSelected
                                            ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                                            : 'border-border/80 bg-background/60'
                                    }`}
                                >
                                    <div
                                        className={`rounded-lg p-2 transition-colors ${
                                            isSelected
                                                ? 'bg-primary text-primary-foreground'
                                                : 'bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground'
                                        }`}
                                    >
                                        <CardIcon className="size-4.5" />
                                    </div>
                                    <div className="space-y-0.5 overflow-hidden">
                                        <h2 className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                                            {card.title}
                                        </h2>
                                        <p className="line-clamp-1 text-[11px] text-muted-foreground">
                                            {card.description}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Filter and Control Bar */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    {/* Category Filter Pills */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                            variant={selectedCategory === 'all' ? 'default' : 'outline'}
                            size="sm"
                            className="h-8 text-xs rounded-full gap-1.5"
                            onClick={() => setSelectedCategory('all')}
                        >
                            <span>All Topics</span>
                            <Badge
                                variant={selectedCategory === 'all' ? 'secondary' : 'outline'}
                                className="px-1.5 py-0 text-[10px] h-4"
                            >
                                {faqs.length}
                            </Badge>
                        </Button>

                        {categories.map((cat) => {
                            const count = faqs.filter(
                                (faq) => faq.category === cat,
                            ).length;
                            const isSelected = selectedCategory === cat;

                            return (
                                <Button
                                    key={cat}
                                    variant={isSelected ? 'default' : 'outline'}
                                    size="sm"
                                    className="h-8 text-xs rounded-full gap-1.5"
                                    onClick={() => setSelectedCategory(cat)}
                                >
                                    <span>{cat}</span>
                                    <Badge
                                        variant={isSelected ? 'secondary' : 'outline'}
                                        className="px-1.5 py-0 text-[10px] h-4"
                                    >
                                        {count}
                                    </Badge>
                                </Button>
                            );
                        })}
                    </div>

                    {/* View Controls: Expand / Collapse All */}
                    <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                        <span className="text-xs text-muted-foreground mr-1">
                            {filteredFaqs.length}{' '}
                            {filteredFaqs.length === 1 ? 'guide' : 'guides'}
                        </span>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={expandAll}
                            className="h-8 text-xs gap-1"
                        >
                            <ChevronDown className="size-3.5" />
                            Expand All
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={collapseAll}
                            className="h-8 text-xs gap-1"
                        >
                            <ChevronUp className="size-3.5" />
                            Collapse All
                        </Button>
                    </div>
                </div>

                {/* FAQ Groups and Guides */}
                {groups.length === 0 ? (
                    <Card className="border-dashed py-12 text-center">
                        <CardContent className="space-y-3">
                            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
                                <Search className="size-6 text-muted-foreground" />
                            </div>
                            <div className="space-y-1">
                                <CardTitle className="text-base">No guides found</CardTitle>
                                <CardDescription className="text-xs">
                                    No instructions match your current search or category
                                    filter.
                                </CardDescription>
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setSearchQuery('');
                                    setSelectedCategory('all');
                                }}
                            >
                                Reset Filters
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-8">
                        {groups.map((group) => (
                            <section key={group.category} className="space-y-3">
                                <div className="flex items-center justify-between border-b border-border/60 pb-2">
                                    <div className="flex items-center gap-2">
                                        <Sparkles className="size-4 text-primary" />
                                        <h2 className="text-sm font-semibold tracking-wide text-foreground uppercase">
                                            {group.category}
                                        </h2>
                                    </div>
                                    <span className="text-xs text-muted-foreground">
                                        {group.items.length}{' '}
                                        {group.items.length === 1
                                            ? 'instruction'
                                            : 'instructions'}
                                    </span>
                                </div>

                                <div className="space-y-3">
                                    {group.items.map((faq) => {
                                        const isOpen = isItemOpen(faq.question);

                                        return (
                                            <Card
                                                key={faq.question}
                                                className={`transition-colors overflow-hidden ${
                                                    isOpen
                                                        ? 'border-primary/40 shadow-xs'
                                                        : 'hover:border-border/80'
                                                }`}
                                            >
                                                <Collapsible
                                                    open={isOpen}
                                                    onOpenChange={() =>
                                                        toggleItem(faq.question)
                                                    }
                                                >
                                                    <CollapsibleTrigger asChild>
                                                        <button
                                                            type="button"
                                                            className="flex w-full items-center justify-between gap-4 p-5 text-left cursor-pointer transition-colors hover:bg-muted/30 focus-visible:outline-hidden"
                                                        >
                                                            <div className="space-y-1">
                                                                <div className="flex items-center gap-2">
                                                                    <Badge
                                                                        variant="outline"
                                                                        className="text-[10px] py-0 px-1.5 h-4.5 text-muted-foreground font-normal"
                                                                    >
                                                                        {faq.category}
                                                                    </Badge>
                                                                    {faq.steps && faq.steps.length > 0 && (
                                                                        <span className="text-[11px] text-primary font-medium flex items-center gap-1">
                                                                            <CheckCircle2 className="size-3" />
                                                                            {faq.steps.length} Steps
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <h3 className="text-base font-semibold text-foreground">
                                                                    {faq.question}
                                                                </h3>
                                                            </div>

                                                            <div className="rounded-full border border-border p-1 text-muted-foreground transition-transform shrink-0">
                                                                <ChevronDown
                                                                    className={`size-4 transition-transform duration-200 ${
                                                                        isOpen ? 'rotate-180 text-primary' : ''
                                                                    }`}
                                                                />
                                                            </div>
                                                        </button>
                                                    </CollapsibleTrigger>

                                                    <CollapsibleContent>
                                                        <div className="border-t border-border/50 bg-card/60 p-5 md:p-6 space-y-5">
                                                            {/* Brief Summary Answer */}
                                                            <p className="text-sm text-muted-foreground leading-relaxed font-normal">
                                                                {faq.answer}
                                                            </p>

                                                            {/* Step-by-Step Instructions */}
                                                            {faq.steps && faq.steps.length > 0 && (
                                                                <div className="rounded-xl border border-border/80 bg-muted/30 p-4 md:p-5 space-y-3.5">
                                                                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground">
                                                                        <ListOrdered className="size-4 text-primary" />
                                                                        <span>
                                                                            Step-by-Step Instructions
                                                                        </span>
                                                                    </div>

                                                                    <ol className="space-y-3">
                                                                        {faq.steps.map(
                                                                            (step, stepIndex) => (
                                                                                <li
                                                                                    key={stepIndex}
                                                                                    className="flex items-start gap-3.5"
                                                                                >
                                                                                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary dark:bg-primary/20">
                                                                                        {stepIndex + 1}
                                                                                    </span>
                                                                                    <span className="pt-0.5 text-sm leading-relaxed text-foreground/90">
                                                                                        {step}
                                                                                    </span>
                                                                                </li>
                                                                            ),
                                                                        )}
                                                                    </ol>
                                                                </div>
                                                            )}

                                                            {/* Pro Tip */}
                                                            {faq.tip && (
                                                                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                                                                    <Lightbulb className="size-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                                                                    <div className="leading-relaxed">
                                                                        <span className="font-semibold">
                                                                            Pro Tip:{' '}
                                                                        </span>
                                                                        <span>{faq.tip}</span>
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </CollapsibleContent>
                                                </Collapsible>
                                            </Card>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                )}

                {/* Need Still Help Section */}
                <Card className="border-border bg-gradient-to-br from-card via-card to-muted/20">
                    <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start">
                        <div className="bg-primary/10 text-primary rounded-xl p-3 shrink-0">
                            <HelpCircle className="size-6" />
                        </div>
                        <div className="space-y-1 flex-1">
                            <CardTitle className="text-lg font-bold">Still need help?</CardTitle>
                            <CardDescription className="text-sm leading-relaxed">
                                If these step-by-step instructions do not resolve your issue,
                                reach out directly to the official university platform support
                                team.
                            </CardDescription>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4 pt-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <Button asChild className="gap-2">
                                <a href={`mailto:${support_email}`}>
                                    <Mail className="size-4" />
                                    Email Support ({support_email})
                                </a>
                            </Button>

                            <Button
                                variant="outline"
                                onClick={copySupportEmail}
                                className="gap-2"
                            >
                                {copiedEmail ? (
                                    <>
                                        <Check className="size-4 text-emerald-500" />
                                        <span>Copied to Clipboard!</span>
                                    </>
                                ) : (
                                    <>
                                        <Copy className="size-4" />
                                        <span>Copy Email</span>
                                    </>
                                )}
                            </Button>
                        </div>

                        <div className="rounded-lg border border-border/60 bg-muted/30 p-3.5 text-xs text-muted-foreground space-y-1">
                            <p className="font-semibold text-foreground">
                                When emailing support, please include:
                            </p>
                            <ul className="list-disc list-inside space-y-0.5 pl-1">
                                <li>Your registered Full Name and Student ID or Organization Name</li>
                                <li>The relevant Event Title, date, and specific issue encountered</li>
                                <li>Screenshots or error messages to help us diagnose and fix problems faster</li>
                            </ul>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
