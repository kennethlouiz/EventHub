import { Head } from '@inertiajs/react';
import { ChevronDown, HelpCircle, Mail, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { index as help } from '@/actions/App/Http/Controllers/HelpController';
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

type FaqItem = {
    category: string;
    question: string;
    answer: string;
};

type FaqGroup = {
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
    const query = searchQuery.trim().toLowerCase();

    const filteredFaqs = useMemo(() => {
        if (query === '') {
            return faqs;
        }

        return faqs.filter((faq) => {
            const haystack = `${faq.category} ${faq.question} ${faq.answer}`.toLowerCase();

            return haystack.includes(query);
        });
    }, [faqs, query]);

    const groups = useMemo(() => groupFaqs(filteredFaqs), [filteredFaqs]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Help & Support" />

            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col space-y-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 border-b border-border pb-8 md:flex-row md:items-end">
                    <div className="space-y-2">
                        <h2 className="text-3xl font-bold tracking-tight">Help & Support</h2>
                        <p className="text-muted-foreground">
                            Frequently asked questions for {getRoleLabel(role)}.
                        </p>
                    </div>
                    <div className="relative w-full md:w-72">
                        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search questions..."
                            className="pl-9"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                {groups.length === 0 ? (
                    <Card>
                        <CardContent className="pt-6 text-sm text-muted-foreground">
                            No questions match your search.
                        </CardContent>
                    </Card>
                ) : (
                    groups.map((group) => (
                        <section key={group.category} className="space-y-3">
                            <h3 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                                {group.category}
                            </h3>
                            <Card>
                                <CardContent className="p-0">
                                    {group.items.map((faq, index) => (
                                        <Collapsible
                                            key={faq.question}
                                            className={`group ${index > 0 ? 'border-t' : ''}`}
                                        >
                                            <CollapsibleTrigger className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left">
                                                <span className="font-medium">{faq.question}</span>
                                                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                                            </CollapsibleTrigger>
                                            <CollapsibleContent>
                                                <p className="px-6 pb-4 text-sm leading-relaxed text-muted-foreground">
                                                    {faq.answer}
                                                </p>
                                            </CollapsibleContent>
                                        </Collapsible>
                                    ))}
                                </CardContent>
                            </Card>
                        </section>
                    ))
                )}

                <Card>
                    <CardHeader className="flex flex-row items-start gap-3">
                        <div className="bg-primary/10 text-primary rounded-full p-2">
                            <HelpCircle className="size-5" />
                        </div>
                        <div className="space-y-1">
                            <CardTitle>Still need help?</CardTitle>
                            <CardDescription>
                                Contact the EventHub support team if these answers do not cover your question.
                            </CardDescription>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <Button asChild variant="outline">
                            <a href={`mailto:${support_email}`}>
                                <Mail className="size-4" />
                                {support_email}
                            </a>
                        </Button>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
