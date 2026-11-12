import { Head, Link } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowRight,
    BookOpen,
    Check,
    ChevronDown,
    ChevronUp,
    Copy,
    GraduationCap,
    HelpCircle,
    Lightbulb,
    Mail,
    Search,
    ShieldCheck,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { index as help } from '@/actions/App/Http/Controllers/HelpController';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { filterHelpItems } from '@/lib/help';
import type { FaqItem, HelpAudience, HelpPageProps } from '@/types';

const AUDIENCE_LABELS: Record<HelpAudience, string> = {
    student: 'Student guide',
    organization: 'Organization guide',
    admin: 'Administrator guide',
    officer: 'Officer guide',
};

export default function Help(props: HelpPageProps) {
    return (
        <HelpContent
            key={props.audience + ':' + (props.workspace?.id ?? '')}
            {...props}
        />
    );
}

function HelpContent({
    audience,
    available_audiences,
    workspace,
    title,
    description,
    faqs,
    workflows,
    quick_topics,
    support_email,
}: HelpPageProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [openItems, setOpenItems] = useState<Record<string, boolean>>({});
    const [copiedEmail, setCopiedEmail] = useState(false);
    const [copyError, setCopyError] = useState(false);
    const filteredFaqs = filterHelpItems(faqs, searchQuery, selectedCategory);
    const filteredSteps = filterHelpItems(
        workflows,
        searchQuery,
        selectedCategory,
    );
    const categories = quick_topics.filter((topic) =>
        faqs.some((faq) => faq.category === topic.id),
    );
    const groups = categories
        .map((category) => ({
            ...category,
            items: filteredFaqs.filter((faq) => faq.category === category.id),
        }))
        .filter((group) => group.items.length > 0);
    const Icon =
        audience === 'admin'
            ? ShieldCheck
            : audience === 'officer' || audience === 'organization'
              ? Users
              : GraduationCap;
    const isOpen = (id: string) =>
        openItems[id] ?? searchQuery.trim().length > 0;

    const openTopic = (topic: FaqItem) => {
        setSearchQuery('');
        setSelectedCategory('all');
        setOpenItems((previous) => ({ ...previous, [topic.id]: true }));
        window.requestAnimationFrame(() => {
            const target = document.getElementById('question-' + topic.id);
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({
                block: 'start',
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                    .matches
                    ? 'instant'
                    : 'smooth',
            });
        });
    };

    const setVisibleOpen = (open: boolean) => {
        setOpenItems((previous) => ({
            ...previous,
            ...Object.fromEntries(filteredFaqs.map((faq) => [faq.id, open])),
        }));
    };

    const copyEmail = async () => {
        if (!support_email) return;
        try {
            await navigator.clipboard.writeText(support_email);
            setCopiedEmail(true);
            setCopyError(false);
        } catch {
            setCopyError(true);
        }
    };

    return (
        <AppLayout
            breadcrumbs={[
                {
                    title: 'Help & Support',
                    href: help({ query: { audience } }),
                },
            ]}
        >
            <Head title={title} />
            <div className="mx-auto w-full max-w-6xl space-y-7 p-4 md:p-8">
                <header className="space-y-5 rounded-2xl border border-border bg-linear-to-br from-card via-card to-primary/5 p-5 sm:p-7">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div className="space-y-3">
                            <Badge variant="secondary" className="gap-1.5">
                                <Icon className="size-3.5 text-primary" />
                                {AUDIENCE_LABELS[audience]}
                            </Badge>
                            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                                {title}
                            </h1>
                            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                                {description}
                            </p>
                        </div>
                        <span className="hidden size-12 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/5 text-primary sm:flex">
                            <HelpCircle className="size-6" />
                        </span>
                    </div>
                    {audience === 'officer' && workspace && (
                        <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm">
                            <p className="font-semibold">{workspace.name}</p>
                            <p className="mt-1 text-muted-foreground">
                                {workspace.position} &middot; Overview always
                                included &middot; {workspace.duties.length}{' '}
                                optional{' '}
                                {workspace.duties.length === 1
                                    ? 'duty'
                                    : 'duties'}
                            </p>
                        </div>
                    )}
                    {available_audiences.length > 1 && (
                        <nav
                            aria-label="Help guide"
                            className="flex flex-wrap gap-2"
                        >
                            {available_audiences.map((option) => (
                                <Button
                                    key={option}
                                    variant={
                                        audience === option
                                            ? 'default'
                                            : 'outline'
                                    }
                                    size="sm"
                                    asChild
                                >
                                    <Link
                                        href={help({
                                            query: { audience: option },
                                        })}
                                        aria-current={
                                            audience === option
                                                ? 'page'
                                                : undefined
                                        }
                                    >
                                        {AUDIENCE_LABELS[option]}
                                    </Link>
                                </Button>
                            ))}
                        </nav>
                    )}
                    <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            type="search"
                            aria-label="Search help"
                            placeholder="Search workflows, questions, prerequisites..."
                            value={searchQuery}
                            onChange={(event) =>
                                setSearchQuery(event.target.value)
                            }
                            className="h-11 bg-background/80 pr-10 pl-10"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-ring"
                                aria-label="Clear search"
                            >
                                <X className="size-4" />
                            </button>
                        )}
                    </div>
                </header>

                <section aria-label="Help topics" className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-sm font-semibold">Browse topics</h2>
                        <p
                            className="text-xs text-muted-foreground"
                            role="status"
                            aria-live="polite"
                        >
                            {filteredSteps.length} workflow steps &middot;{' '}
                            {filteredFaqs.length} questions
                        </p>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:thin] sm:flex-wrap">
                        <Button
                            type="button"
                            size="sm"
                            className="shrink-0 rounded-full text-xs"
                            variant={
                                selectedCategory === 'all'
                                    ? 'default'
                                    : 'outline'
                            }
                            aria-pressed={selectedCategory === 'all'}
                            onClick={() => setSelectedCategory('all')}
                        >
                            All topics{' '}
                            <span className="opacity-75">{faqs.length}</span>
                        </Button>
                        {categories.map((topic) => (
                            <Button
                                key={topic.id}
                                type="button"
                                size="sm"
                                className="shrink-0 rounded-full text-xs"
                                variant={
                                    selectedCategory === topic.id
                                        ? 'default'
                                        : 'outline'
                                }
                                aria-pressed={selectedCategory === topic.id}
                                onClick={() => setSelectedCategory(topic.id)}
                            >
                                {topic.label}
                                <span className="opacity-75">
                                    {topic.count}
                                </span>
                            </Button>
                        ))}
                    </div>
                </section>

                {filteredSteps.length > 0 && (
                    <section
                        className="space-y-4"
                        aria-labelledby="workflow-title"
                    >
                        <div>
                            <h2
                                id="workflow-title"
                                className="flex items-center gap-2 text-lg font-semibold"
                            >
                                <BookOpen className="size-5 text-primary" />
                                Your workflow
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Follow the steps that apply to your task.
                                Prerequisites explain when each step is
                                available.
                            </p>
                            {audience === 'officer' && (
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Only workflow tasks included in your current
                                    duties are shown.
                                </p>
                            )}
                        </div>
                        <ol className="grid gap-3 md:grid-cols-2">
                            {filteredSteps.map((step) => (
                                <li
                                    key={step.id}
                                    value={step.number}
                                    className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5"
                                >
                                    <div className="flex items-start gap-3">
                                        <span
                                            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                                            aria-hidden="true"
                                        >
                                            {step.number}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <h3 className="text-sm font-semibold">
                                                <span className="sr-only">
                                                    Step {step.number}:{' '}
                                                </span>
                                                {step.title}
                                            </h3>
                                            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                                <span className="font-medium text-foreground">
                                                    Before you start:{' '}
                                                </span>
                                                {step.prerequisite}
                                            </p>
                                            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                                <span className="font-medium text-foreground">
                                                    Result:{' '}
                                                </span>
                                                {step.result}
                                            </p>
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8 text-xs"
                                                    onClick={() => {
                                                        const topic = faqs.find(
                                                            (faq) =>
                                                                faq.id ===
                                                                step.topic_id,
                                                        );
                                                        if (topic)
                                                            openTopic(topic);
                                                    }}
                                                >
                                                    Read steps
                                                    <ArrowDown className="size-3.5" />
                                                </Button>
                                                {step.action && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-8 text-xs"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={
                                                                step.action.href
                                                            }
                                                        >
                                                            {step.action.label}
                                                            <ArrowRight className="size-3.5" />
                                                        </Link>
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </section>
                )}

                {filteredFaqs.length > 0 && (
                    <section className="space-y-4" aria-labelledby="faq-title">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2
                                id="faq-title"
                                className="text-lg font-semibold"
                            >
                                Questions &amp; troubleshooting
                            </h2>
                            <div className="flex gap-1">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="text-xs"
                                    onClick={() => setVisibleOpen(true)}
                                >
                                    <ChevronDown className="size-3.5" />
                                    Expand all
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="text-xs"
                                    onClick={() => setVisibleOpen(false)}
                                >
                                    <ChevronUp className="size-3.5" />
                                    Collapse all
                                </Button>
                            </div>
                        </div>
                        {groups.map((group) => (
                            <section
                                key={group.id}
                                className="space-y-2"
                                aria-label={group.label}
                            >
                                <h3 className="text-sm font-semibold text-muted-foreground">
                                    {group.label}
                                </h3>
                                <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                                    {group.items.map((faq) => (
                                        <Collapsible
                                            key={faq.id}
                                            open={isOpen(faq.id)}
                                            onOpenChange={(open) =>
                                                setOpenItems((previous) => ({
                                                    ...previous,
                                                    [faq.id]: open,
                                                }))
                                            }
                                        >
                                            <CollapsibleTrigger
                                                id={'question-' + faq.id}
                                                className="flex w-full scroll-mt-24 items-center justify-between gap-4 p-4 text-left text-sm font-medium transition-colors hover:bg-muted/40 focus-visible:outline-ring sm:px-5"
                                            >
                                                {faq.question}
                                                <ChevronDown
                                                    className={
                                                        'size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ' +
                                                        (isOpen(faq.id)
                                                            ? 'rotate-180'
                                                            : '')
                                                    }
                                                    aria-hidden="true"
                                                />
                                            </CollapsibleTrigger>
                                            <CollapsibleContent>
                                                <div className="space-y-4 px-4 pb-5 sm:px-5">
                                                    <p className="text-sm leading-relaxed text-muted-foreground">
                                                        {faq.answer}
                                                    </p>
                                                    <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-foreground/90">
                                                        {faq.steps.map(
                                                            (step, index) => (
                                                                <li
                                                                    key={
                                                                        faq.id +
                                                                        '-' +
                                                                        index
                                                                    }
                                                                    className="pl-1"
                                                                >
                                                                    {step}
                                                                </li>
                                                            ),
                                                        )}
                                                    </ol>
                                                    {faq.tip && (
                                                        <p className="flex items-start gap-2 rounded-lg border border-primary/15 bg-primary/5 p-3 text-xs leading-relaxed">
                                                            <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" />
                                                            {faq.tip}
                                                        </p>
                                                    )}
                                                    {faq.action && (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            asChild
                                                        >
                                                            <Link
                                                                href={
                                                                    faq.action
                                                                        .href
                                                                }
                                                            >
                                                                {
                                                                    faq.action
                                                                        .label
                                                                }
                                                                <ArrowRight className="size-4" />
                                                            </Link>
                                                        </Button>
                                                    )}
                                                </div>
                                            </CollapsibleContent>
                                        </Collapsible>
                                    ))}
                                </div>
                            </section>
                        ))}
                    </section>
                )}

                {filteredSteps.length === 0 && filteredFaqs.length === 0 && (
                    <Card className="border-dashed py-8 text-center">
                        <CardContent className="space-y-3">
                            <Search className="mx-auto size-7 text-muted-foreground" />
                            <h2 className="font-semibold">No guides found</h2>
                            <p className="text-sm text-muted-foreground">
                                Try another word or choose All topics.
                            </p>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setSearchQuery('');
                                    setSelectedCategory('all');
                                }}
                            >
                                Reset search and topics
                            </Button>
                        </CardContent>
                    </Card>
                )}

                <Card className="border-primary/15 bg-primary/5">
                    <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Mail className="size-4 text-primary" />
                            Still need help?
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                        <p className="leading-relaxed text-muted-foreground">
                            For registration, payments, attendance, evaluations,
                            or templates, contact the event organizer first. For
                            account or platform issues, contact support with the
                            page, error code, and action attempted. Keep
                            passwords and verification codes private.
                        </p>
                        {support_email ? (
                            <div className="flex flex-wrap items-center gap-2">
                                <a
                                    className="min-w-0 font-medium break-all text-primary underline-offset-4 hover:underline"
                                    href={'mailto:' + support_email}
                                >
                                    {support_email}
                                </a>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={copyEmail}
                                >
                                    {copiedEmail ? (
                                        <Check className="size-4" />
                                    ) : (
                                        <Copy className="size-4" />
                                    )}
                                    {copiedEmail ? 'Copied' : 'Copy email'}
                                </Button>
                            </div>
                        ) : (
                            <p className="text-muted-foreground">
                                Ask your organization or campus administrator
                                for the current support contact.
                            </p>
                        )}
                        {copyError && (
                            <p
                                role="status"
                                className="text-xs text-muted-foreground"
                            >
                                Copy is unavailable. Select the email address to
                                copy it, or open the email link.
                            </p>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
