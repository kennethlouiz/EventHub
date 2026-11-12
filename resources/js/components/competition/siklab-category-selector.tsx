import { BookOpen, Search } from 'lucide-react';
import { useRef, useState } from 'react';

import { SiklabRulesDialog } from '@/components/competition/siklab-rules-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type {
    SiklabCategory,
    SiklabRulesCatalog,
    SiklabSelection,
} from '@/lib/siklab-rules';
import {
    availableSiklabCategories,
    filterSiklabCategories,
    isSiklabSelected,
    selectedSiklabGroups,
    updateSiklabSelection,
} from '@/lib/siklab-rules';

interface Props {
    catalog: SiklabRulesCatalog;
    competitionKind: string;
    selection: SiklabSelection;
    onChange: (selection: SiklabSelection) => void;
    errors?: Partial<Record<keyof SiklabSelection, string>>;
}

export function SiklabSelectionSummary({
    catalog,
    competitionKind,
    selection,
}: Pick<Props, 'catalog' | 'competitionKind' | 'selection'>) {
    const groups = selectedSiklabGroups(catalog, selection, competitionKind);

    return (
        <div aria-label="Selected SIKLAB categories" className="space-y-4">
            {groups.map((group) => (
                <section key={group.id} className="space-y-2">
                    <h4 className="text-sm font-semibold">
                        {group.label} ({group.categories.length})
                    </h4>
                    {group.subgroups.length > 0 ? (
                        group.subgroups.map((subgroup) => {
                            const categories = group.categories.filter(
                                (category) => category.subgroup === subgroup,
                            );
                            return (
                                categories.length > 0 && (
                                    <div key={subgroup}>
                                        <p className="text-xs font-medium text-primary">
                                            {subgroup}
                                        </p>
                                        <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                                            {categories.map((category) => (
                                                <li key={category.id}>
                                                    {category.name}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )
                            );
                        })
                    ) : (
                        <ul className="space-y-1 text-xs text-muted-foreground">
                            {group.categories.map((category) => (
                                <li key={category.id}>{category.name}</li>
                            ))}
                        </ul>
                    )}
                </section>
            ))}
        </div>
    );
}

export function SiklabCategorySelector({
    catalog,
    competitionKind,
    selection,
    onChange,
    errors = {},
}: Props) {
    const [query, setQuery] = useState('');
    const [groupFilter, setGroupFilter] = useState('all');
    const [rules, setRules] = useState<{
        open: boolean;
        category: string | null;
    }>({ open: false, category: null });
    const returnFocus = useRef<HTMLButtonElement | null>(null);
    const available = availableSiklabCategories(catalog, competitionKind);
    const groups = catalog.groups.filter((group) =>
        available.some((category) => category.group_id === group.id),
    );
    const effectiveGroup = groups.some((group) => group.id === groupFilter)
        ? groupFilter
        : 'all';
    const shown = filterSiklabCategories(
        catalog,
        available,
        effectiveGroup,
        query,
    );
    const selectedCount = available.filter((category) =>
        isSiklabSelected(selection, category),
    ).length;
    const viewRules = (
        button: HTMLButtonElement,
        category: SiklabCategory | null,
    ) => {
        returnFocus.current = button;
        setRules({ open: true, category: category?.id ?? null });
    };
    const cards = (categories: SiklabCategory[]) => (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {categories.map((category) => {
                const checked = isSiklabSelected(selection, category);
                return (
                    <article
                        key={category.id}
                        className={
                            'flex flex-col rounded-xl border p-3 ' +
                            (checked
                                ? 'border-primary bg-primary/10'
                                : 'border-border bg-background')
                        }
                    >
                        <label className="flex flex-1 cursor-pointer items-start gap-3">
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={(event) =>
                                    onChange(
                                        updateSiklabSelection(
                                            selection,
                                            [category],
                                            event.target.checked,
                                        ),
                                    )
                                }
                                className="mt-1 size-4 shrink-0 accent-primary"
                            />
                            <span className="min-w-0">
                                <span className="block text-sm font-semibold">
                                    {category.name}
                                </span>
                                <span className="mt-1 block text-xs text-muted-foreground">
                                    {category.participation}
                                </span>
                            </span>
                        </label>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2">
                            <span className="text-xs text-muted-foreground">
                                {category.kind === 'sport'
                                    ? category.format_label
                                    : category.rounds_count > 0
                                      ? category.rounds_count + ' rounds'
                                      : category.criteria_count > 0
                                        ? category.criteria_count + ' criteria'
                                        : 'Criteria awaiting confirmation'}
                            </span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 px-2 text-primary"
                                aria-label={'View rules for ' + category.name}
                                onClick={(event) =>
                                    viewRules(event.currentTarget, category)
                                }
                            >
                                <BookOpen className="size-3.5" />
                                View rules
                            </Button>
                        </div>
                        {category.confirmation_required && (
                            <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                                Details require confirmation
                            </p>
                        )}
                    </article>
                );
            })}
        </div>
    );

    return (
        <section
            className="space-y-4 rounded-xl border p-4 sm:p-5"
            aria-labelledby="siklab-selector-heading"
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 id="siklab-selector-heading" className="font-semibold">
                        Select SIKLAB Event Categories
                    </h3>
                    <p
                        role="status"
                        className="mt-1 text-sm text-muted-foreground"
                    >
                        {selectedCount} of {available.length} selected
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                            onChange(
                                updateSiklabSelection(
                                    selection,
                                    available,
                                    true,
                                ),
                            )
                        }
                    >
                        Select all
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                            onChange(
                                updateSiklabSelection(
                                    selection,
                                    available,
                                    false,
                                ),
                            )
                        }
                    >
                        Clear
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(event) =>
                            viewRules(event.currentTarget, null)
                        }
                    >
                        <BookOpen className="size-4" />
                        SIKLAB Official Rules
                    </Button>
                </div>
            </div>
            <div className="relative">
                <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
                <Input
                    aria-label="Search SIKLAB categories"
                    placeholder="Search categories or groups..."
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className="pl-9"
                />
            </div>
            <div
                className="flex flex-wrap gap-2"
                aria-label="Filter category groups"
            >
                <Button
                    type="button"
                    size="sm"
                    variant={effectiveGroup === 'all' ? 'default' : 'outline'}
                    aria-pressed={effectiveGroup === 'all'}
                    onClick={() => setGroupFilter('all')}
                >
                    All ({available.length})
                </Button>
                {groups.map((group) => (
                    <Button
                        key={group.id}
                        type="button"
                        size="sm"
                        variant={
                            effectiveGroup === group.id ? 'default' : 'outline'
                        }
                        aria-pressed={effectiveGroup === group.id}
                        onClick={() => setGroupFilter(group.id)}
                    >
                        {group.label} (
                        {
                            available.filter(
                                (category) => category.group_id === group.id,
                            ).length
                        }
                        )
                    </Button>
                ))}
            </div>
            {errors.selected_sports && (
                <p
                    className="text-sm text-destructive"
                    id="selected_sports"
                    tabIndex={-1}
                >
                    {errors.selected_sports}
                </p>
            )}
            {errors.selected_culturals && (
                <p
                    className="text-sm text-destructive"
                    id="selected_culturals"
                    tabIndex={-1}
                >
                    {errors.selected_culturals}
                </p>
            )}
            <div className="max-h-[640px] space-y-6 overflow-y-auto pr-1">
                {groups.map((group) => {
                    const categories = shown.filter(
                        (category) => category.group_id === group.id,
                    );
                    if (categories.length === 0) return null;
                    const groupAvailable = available.filter(
                        (category) => category.group_id === group.id,
                    );
                    return (
                        <section
                            key={group.id}
                            aria-labelledby={'siklab-group-' + group.id}
                            className="space-y-3"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4
                                    id={'siklab-group-' + group.id}
                                    className="flex items-center gap-2 text-sm font-semibold text-primary"
                                >
                                    {group.label}
                                    <Badge variant="secondary">
                                        {
                                            groupAvailable.filter((category) =>
                                                isSiklabSelected(
                                                    selection,
                                                    category,
                                                ),
                                            ).length
                                        }{' '}
                                        / {groupAvailable.length}
                                    </Badge>
                                </h4>
                                <div className="flex gap-3 text-xs">
                                    <button
                                        type="button"
                                        className="text-primary underline underline-offset-4"
                                        onClick={() =>
                                            onChange(
                                                updateSiklabSelection(
                                                    selection,
                                                    categories,
                                                    true,
                                                ),
                                            )
                                        }
                                    >
                                        Select all shown
                                    </button>
                                    <button
                                        type="button"
                                        className="text-muted-foreground underline underline-offset-4"
                                        onClick={() =>
                                            onChange(
                                                updateSiklabSelection(
                                                    selection,
                                                    categories,
                                                    false,
                                                ),
                                            )
                                        }
                                    >
                                        Clear shown
                                    </button>
                                </div>
                            </div>
                            {group.subgroups.length > 0
                                ? group.subgroups.map((subgroup) => {
                                      const children = categories.filter(
                                          (category) =>
                                              category.subgroup === subgroup,
                                      );
                                      return (
                                          children.length > 0 && (
                                              <div
                                                  key={subgroup}
                                                  className="space-y-2"
                                              >
                                                  <h5 className="text-sm font-medium">
                                                      {subgroup}
                                                  </h5>
                                                  {cards(children)}
                                              </div>
                                          )
                                      );
                                  })
                                : cards(categories)}
                        </section>
                    );
                })}
                {shown.length === 0 && (
                    <p
                        role="status"
                        className="py-8 text-center text-sm text-muted-foreground"
                    >
                        No matching SIKLAB categories.
                    </p>
                )}
            </div>
            {rules.open && (
                <SiklabRulesDialog
                    key={rules.category ?? 'general'}
                    catalog={catalog}
                    categoryId={rules.category}
                    open={rules.open}
                    onOpenChange={(open) =>
                        setRules((previous) => ({ ...previous, open }))
                    }
                    returnFocus={returnFocus}
                />
            )}
        </section>
    );
}
