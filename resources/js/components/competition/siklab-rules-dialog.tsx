import { BookOpen, ExternalLink, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import type { RefObject } from 'react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { SiklabRulesCatalog } from '@/lib/siklab-rules';
import { filterSiklabCategories } from '@/lib/siklab-rules';

interface Props {
    catalog: SiklabRulesCatalog;
    categoryId: string | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    returnFocus: RefObject<HTMLButtonElement | null>;
}

export function SiklabSourceReference({
    pages,
    documentUrl,
}: {
    pages: number[];
    documentUrl: string;
}) {
    const sortedPages = [...new Set(pages)].sort((a, b) => a - b);
    if (sortedPages.length === 0) {
        return null;
    }

    const ranges: string[] = [];
    for (let index = 0; index < sortedPages.length; index++) {
        const first = sortedPages[index];
        let last = first;
        while (sortedPages[index + 1] === last + 1) {
            last = sortedPages[++index];
        }
        ranges.push(first === last ? String(first) : `${first}\u2013${last}`);
    }

    return (
        <footer className="border-t pt-4 text-xs text-muted-foreground">
            <a
                href={`${documentUrl}#page=${sortedPages[0]}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline"
            >
                <ExternalLink
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                />
                Source: approved proposal (
                {sortedPages.length === 1 ? 'page' : 'pages'}{' '}
                {ranges.join(', ')})
                <span className="sr-only"> (opens in a new tab)</span>
            </a>
        </footer>
    );
}

export function SiklabRulesDialog({
    catalog,
    categoryId,
    open,
    onOpenChange,
    returnFocus,
}: Props) {
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(categoryId ?? 'general');
    const contentRef = useRef<HTMLDivElement>(null);
    const matches = filterSiklabCategories(
        catalog,
        catalog.categories,
        'all',
        query,
    );
    const category = catalog.categories.find((item) => item.id === selected);
    const navigate = (id: string) => {
        setSelected(id);
        contentRef.current?.scrollTo({ top: 0 });
        contentRef.current?.focus({ preventScroll: true });
    };
    const sourcePages = category
        ? category.source_pages
        : selected === 'points'
          ? [4]
          : [...catalog.general_source_pages, 19];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="flex h-[90dvh] max-h-[900px] flex-col overflow-hidden p-0 sm:max-w-5xl"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    returnFocus.current?.focus({ preventScroll: true });
                }}
            >
                <DialogHeader className="shrink-0 border-b px-5 pt-5 pb-4 text-left">
                    <DialogTitle className="flex items-center gap-2">
                        <BookOpen className="size-5 text-primary" />
                        SIKLAB Official Rules
                    </DialogTitle>
                    <DialogDescription>{catalog.source_note}</DialogDescription>
                    <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="mt-2 w-fit"
                    >
                        <a
                            href={catalog.source_document_url}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <ExternalLink className="size-4" />
                            Open approved PDF
                            <span className="sr-only">
                                {' '}
                                (opens in a new tab)
                            </span>
                        </a>
                    </Button>
                </DialogHeader>
                <div className="grid min-h-0 flex-1 md:grid-cols-[260px_1fr]">
                    <nav
                        aria-label="Rules categories"
                        className="flex min-h-0 flex-col gap-3 border-b p-4 md:border-r md:border-b-0"
                    >
                        <div className="relative">
                            <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
                            <Input
                                aria-label="Search rules categories"
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                                placeholder="Search categories..."
                                className="pl-9"
                            />
                        </div>
                        <select
                            aria-label="Choose rules section"
                            className="w-full rounded-md border bg-background p-2 text-sm md:hidden"
                            value={selected}
                            onChange={(event) => navigate(event.target.value)}
                        >
                            <option value="general">General guidelines</option>
                            {category &&
                                !matches.some(
                                    (item) => item.id === selected,
                                ) && (
                                    <option value={category.id}>
                                        {category.name}
                                    </option>
                                )}
                            <option value="points">
                                Overall scoring tables
                            </option>
                            {catalog.groups.map((group) => (
                                <optgroup key={group.id} label={group.label}>
                                    {matches
                                        .filter(
                                            (item) =>
                                                item.group_id === group.id,
                                        )
                                        .map((item) => (
                                            <option
                                                key={item.id}
                                                value={item.id}
                                            >
                                                {item.name}
                                            </option>
                                        ))}
                                </optgroup>
                            ))}
                        </select>
                        {matches.length === 0 && (
                            <p
                                role="status"
                                className="text-sm text-muted-foreground md:hidden"
                            >
                                No matching categories.
                            </p>
                        )}
                        <div className="hidden min-h-0 flex-1 space-y-4 overflow-y-auto md:block">
                            <div className="grid gap-1">
                                {[
                                    ['general', 'General guidelines'],
                                    ['points', 'Overall scoring tables'],
                                ].map(([id, label]) => (
                                    <button
                                        type="button"
                                        key={id}
                                        aria-current={
                                            selected === id ? 'page' : undefined
                                        }
                                        onClick={() => navigate(id)}
                                        className="rounded-md p-2 text-left text-sm hover:bg-accent aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary"
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                            {catalog.groups.map((group) => (
                                <div key={group.id} className="space-y-1">
                                    <p className="text-xs font-semibold text-muted-foreground">
                                        {group.label}
                                    </p>
                                    {matches
                                        .filter(
                                            (item) =>
                                                item.group_id === group.id,
                                        )
                                        .map((item) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                aria-current={
                                                    selected === item.id
                                                        ? 'page'
                                                        : undefined
                                                }
                                                onClick={() =>
                                                    navigate(item.id)
                                                }
                                                className="block w-full rounded-md p-2 text-left text-sm hover:bg-accent aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary"
                                            >
                                                {item.name}
                                            </button>
                                        ))}
                                </div>
                            ))}
                            {matches.length === 0 && (
                                <p
                                    role="status"
                                    className="text-sm text-muted-foreground"
                                >
                                    No matching categories.
                                </p>
                            )}
                        </div>
                    </nav>
                    <div
                        ref={contentRef}
                        aria-label={
                            category?.name ??
                            (selected === 'points'
                                ? 'Overall scoring tables'
                                : 'General guidelines')
                        }
                        tabIndex={-1}
                        className="min-h-0 space-y-5 overflow-y-auto p-5 outline-none"
                    >
                        {selected === 'general' && (
                            <>
                                <h3 className="text-lg font-semibold">
                                    General guidelines
                                </h3>
                                <ol className="list-decimal space-y-4 pl-6 text-sm leading-relaxed">
                                    {catalog.general_guidelines.map((rule) => (
                                        <li
                                            key={rule.number}
                                            value={rule.number}
                                        >
                                            {rule.text}
                                        </li>
                                    ))}
                                </ol>
                                <h3 className="text-lg font-semibold">
                                    Socio-Cultural and Special Events
                                </h3>
                                <ul className="list-disc space-y-2 pl-6 text-sm">
                                    {catalog.cultural_guidelines.map((rule) => (
                                        <li key={rule}>{rule}</li>
                                    ))}
                                </ul>
                            </>
                        )}
                        {selected === 'points' && (
                            <>
                                <h3 className="text-lg font-semibold">
                                    Overall scoring tables
                                </h3>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    {catalog.overall_points.map((tier) => (
                                        <section
                                            key={tier.label}
                                            className="rounded-xl border p-4"
                                        >
                                            <h4 className="mb-3 font-semibold">
                                                {tier.label}
                                            </h4>
                                            <dl className="space-y-2 text-sm">
                                                {Object.entries(
                                                    tier.points,
                                                ).map(([place, points]) => (
                                                    <div
                                                        key={place}
                                                        className="flex justify-between gap-3"
                                                    >
                                                        <dt className="capitalize">
                                                            {place.replaceAll(
                                                                '_',
                                                                ' ',
                                                            )}
                                                        </dt>
                                                        <dd>{points} points</dd>
                                                    </div>
                                                ))}
                                            </dl>
                                        </section>
                                    ))}
                                </div>
                            </>
                        )}
                        {category && (
                            <>
                                <div>
                                    <p className="mb-1 text-sm text-primary">
                                        {
                                            catalog.groups.find(
                                                (group) =>
                                                    group.id ===
                                                    category.group_id,
                                            )?.label
                                        }
                                        {category.subgroup &&
                                            ' / ' + category.subgroup}
                                    </p>
                                    <h3 className="text-xl font-semibold">
                                        {category.name}
                                    </h3>
                                    <p className="mt-2 text-sm text-muted-foreground">
                                        {category.participation}
                                    </p>
                                </div>
                                {category.confirmation_required && (
                                    <p
                                        role="note"
                                        className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300"
                                    >
                                        {category.confirmation_required}
                                    </p>
                                )}
                                <dl className="space-y-4 text-sm">
                                    {category.info.map((row) => (
                                        <div key={row.label}>
                                            <dt className="font-semibold">
                                                {row.label}
                                            </dt>
                                            <dd className="mt-1 leading-relaxed whitespace-pre-line text-muted-foreground">
                                                {row.value}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                                {category.criteria.length > 0 && (
                                    <section>
                                        <h4 className="mb-3 font-semibold">
                                            Judging criteria
                                        </h4>
                                        <dl className="space-y-2 text-sm">
                                            {category.criteria.map(
                                                (criterion) => (
                                                    <div
                                                        key={criterion.name}
                                                        className="flex justify-between gap-4 border-b pb-2"
                                                    >
                                                        <dt>
                                                            {criterion.name}
                                                        </dt>
                                                        <dd className="shrink-0">
                                                            {criterion.weight}%
                                                        </dd>
                                                    </div>
                                                ),
                                            )}
                                        </dl>
                                    </section>
                                )}
                                {category.deductions && (
                                    <section>
                                        <h4 className="font-semibold">
                                            Deductions
                                        </h4>
                                        <p className="mt-2 text-sm leading-relaxed">
                                            {category.deductions}
                                        </p>
                                    </section>
                                )}
                                {category.points_table.length > 0 && (
                                    <section>
                                        <h4 className="mb-3 font-semibold">
                                            Default placement points
                                        </h4>
                                        <dl className="space-y-2 text-sm">
                                            {category.points_table.map(
                                                (row) => (
                                                    <div
                                                        className="flex justify-between gap-3"
                                                        key={row.label}
                                                    >
                                                        <dt>{row.label}</dt>
                                                        <dd>{row.points}</dd>
                                                    </div>
                                                ),
                                            )}
                                        </dl>
                                    </section>
                                )}
                            </>
                        )}
                        <SiklabSourceReference
                            pages={sourcePages}
                            documentUrl={catalog.source_document_url}
                        />
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
