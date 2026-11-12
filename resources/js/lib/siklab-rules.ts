export interface SiklabGroup {
    id: string;
    label: string;
    kind: 'sport' | 'cultural';
    subgroups: string[];
}
export interface SiklabCategory {
    id: string;
    name: string;
    kind: 'sport' | 'cultural';
    group_id: string;
    subgroup: string | null;
    participation: string | null;
    format_label: string | null;
    criteria_count: number;
    rounds_count: number;
    confirmation_required: string | null;
    source_pages: number[];
    info: { label: string; value: string }[];
    criteria: { name: string; weight: number }[];
    deductions: string | null;
    points_table: { label: string; points: number }[];
}
export interface SiklabRulesCatalog {
    title: string;
    source_document_url: string;
    source_note: string;
    general_guidelines: { number: number; text: string }[];
    general_source_pages: number[];
    cultural_guidelines: string[];
    groups: SiklabGroup[];
    categories: SiklabCategory[];
    overall_points: { label: string; points: Record<string, number> }[];
}
export interface SiklabSelection {
    selected_sports: string[];
    selected_culturals: string[];
}
export function availableSiklabCategories(
    catalog: SiklabRulesCatalog,
    kind: string,
): SiklabCategory[] {
    return catalog.categories.filter((category) =>
        category.kind === 'sport'
            ? ['sports', 'sports_and_cultural'].includes(kind)
            : ['cultural', 'sports_and_cultural'].includes(kind),
    );
}
export function filterSiklabCategories(
    catalog: SiklabRulesCatalog,
    categories: SiklabCategory[],
    group: string,
    query: string,
): SiklabCategory[] {
    const search = query.trim().toLowerCase();
    return categories.filter(
        (category) =>
            (group === 'all' || category.group_id === group) &&
            [
                category.name,
                category.subgroup,
                catalog.groups.find((item) => item.id === category.group_id)
                    ?.label,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(search),
    );
}
export function isSiklabSelected(
    selection: SiklabSelection,
    category: SiklabCategory,
): boolean {
    return (
        category.kind === 'sport'
            ? selection.selected_sports
            : selection.selected_culturals
    ).includes(category.name);
}
export function updateSiklabSelection(
    selection: SiklabSelection,
    categories: SiklabCategory[],
    checked: boolean,
): SiklabSelection {
    const next = {
        selected_sports: [...selection.selected_sports],
        selected_culturals: [...selection.selected_culturals],
    };
    for (const category of categories) {
        const key =
            category.kind === 'sport'
                ? 'selected_sports'
                : 'selected_culturals';
        next[key] = checked
            ? [...new Set([...next[key], category.name])]
            : next[key].filter((name) => name !== category.name);
    }
    return next;
}
export function selectedSiklabGroups(
    catalog: SiklabRulesCatalog,
    selection: SiklabSelection,
    competitionKind = 'sports_and_cultural',
) {
    const available = availableSiklabCategories(catalog, competitionKind);
    return catalog.groups
        .map((group) => ({
            ...group,
            categories: available.filter(
                (category) =>
                    category.group_id === group.id &&
                    isSiklabSelected(selection, category),
            ),
        }))
        .filter((group) => group.categories.length > 0);
}
