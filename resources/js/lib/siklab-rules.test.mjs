import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import {
    prepareCompetitionCreatePayload,
    prepareCompetitionEditPayload,
    createEmptySportEntry,
} from './event-form-sections.ts';
import {
    availableSiklabCategories,
    filterSiklabCategories,
    isSiklabSelected,
    selectedSiklabGroups,
    updateSiklabSelection,
} from './siklab-rules.ts';

const root = new URL('../', import.meta.url);
registerHooks({
    resolve(specifier, context, next) {
        if (
            specifier.startsWith('@/') ||
            (specifier.startsWith('.') &&
                context.parentURL?.startsWith(root.href))
        ) {
            const base = fileURLToPath(
                specifier.startsWith('@/')
                    ? new URL(specifier.slice(2), root)
                    : new URL(specifier, context.parentURL),
            );
            const resolved = [
                base,
                base + '.tsx',
                base + '.ts',
                base + '/index.ts',
            ].find(
                (candidate) =>
                    existsSync(candidate) && statSync(candidate).isFile(),
            );
            if (resolved)
                return {
                    url: pathToFileURL(resolved).href,
                    shortCircuit: true,
                };
        }
        return next(specifier, context);
    },
    load(url, context, next) {
        if (url === new URL('layouts/app-layout.tsx', root).href) {
            return {
                format: 'module',
                shortCircuit: true,
                source: 'export default function Layout({ children }) { return children; }',
            };
        }
        if (url.startsWith(root.href) && /\.tsx?$/.test(url)) {
            return {
                format: 'module',
                shortCircuit: true,
                source: ts.transpileModule(
                    readFileSync(fileURLToPath(url), 'utf8'),
                    {
                        compilerOptions: {
                            module: ts.ModuleKind.ESNext,
                            target: ts.ScriptTarget.ES2022,
                            jsx: ts.JsxEmit.ReactJSX,
                        },
                    },
                ).outputText,
            };
        }
        return next(url, context);
    },
});
const category = (name, kind, group_id, subgroup = null) => ({
    id: kind + ':' + name,
    name,
    kind,
    group_id,
    subgroup,
    participation: '4 players',
    format_label: 'Round Robin',
    criteria_count: 3,
    rounds_count: 0,
    confirmation_required: null,
    source_pages: [19],
    info: [],
    criteria: [],
    deductions: null,
    points_table: [],
});
const catalog = {
    title: 'SIKLAB Official Rules',
    source_document_url: '/document',
    source_note: 'Approved source',
    general_guidelines: [],
    general_source_pages: [3],
    cultural_guidelines: [],
    overall_points: [],
    groups: [
        { id: 'sports', label: 'Sports Events', kind: 'sport', subgroups: [] },
        {
            id: 'socio_cultural',
            label: 'Socio-Cultural Events',
            kind: 'cultural',
            subgroups: ['Literary', 'Musical'],
        },
        {
            id: 'special_events',
            label: 'Special Events',
            kind: 'cultural',
            subgroups: [],
        },
        { id: 'e_games', label: 'E-Games', kind: 'sport', subgroups: [] },
    ],
    categories: [
        category("Chess (Men's)", 'sport', 'sports'),
        category('Pop Solo', 'cultural', 'socio_cultural', 'Musical'),
        category('Quiz Bowl', 'cultural', 'special_events'),
        category('Call of Duty', 'sport', 'e_games'),
    ],
};
const selection = {
    selected_sports: ["Chess (Men's)"],
    selected_culturals: ['Quiz Bowl'],
};

test('suite filtering keeps E-Games under Sports and Special Events under Cultural', () => {
    assert.deepEqual(
        availableSiklabCategories(catalog, 'sports').map(
            (item) => item.group_id,
        ),
        ['sports', 'e_games'],
    );
    assert.deepEqual(
        availableSiklabCategories(catalog, 'cultural').map(
            (item) => item.group_id,
        ),
        ['socio_cultural', 'special_events'],
    );
    assert.equal(
        availableSiklabCategories(catalog, 'sports_and_cultural').length,
        4,
    );
});
test('search matches names subgroups and groups and empty searches return clear results', () => {
    assert.equal(
        filterSiklabCategories(catalog, catalog.categories, 'all', 'musical')[0]
            .name,
        'Pop Solo',
    );
    assert.equal(
        filterSiklabCategories(catalog, catalog.categories, 'all', ' E-Games ')
            .length,
        1,
    );
    assert.equal(
        filterSiklabCategories(catalog, catalog.categories, 'sports', 'Pop')
            .length,
        0,
    );
    assert.equal(
        filterSiklabCategories(catalog, catalog.categories, 'all', 'nothing')
            .length,
        0,
    );
});
test('filtered selection updates are immutable and preserve selections in other groups', () => {
    const shown = filterSiklabCategories(
        catalog,
        catalog.categories,
        'e_games',
        '',
    );
    const added = updateSiklabSelection(selection, shown, true);
    assert.deepEqual(added.selected_sports, ["Chess (Men's)", 'Call of Duty']);
    assert.deepEqual(updateSiklabSelection(added, shown, false), selection);
    assert.deepEqual(selection.selected_sports, ["Chess (Men's)"]);
    assert.equal(isSiklabSelected(added, shown[0]), true);
    assert.deepEqual(
        selectedSiklabGroups(catalog, added).map((group) => group.id),
        ['sports', 'special_events', 'e_games'],
    );
});
test('the actual edit submission retains persisted IDs while selected names provision new templates', () => {
    const form = {
        title: 'SIKLAB',
        category: 'competition',
        competition_kind: 'sports_and_cultural',
        competition_ruleset: 'cspc_intramurals_2025',
        selected_sports: ["Chess (Men's)", 'New sport'],
        selected_culturals: ['Pop Solo'],
        sports: [
            { ...createEmptySportEntry("Chess (Men's)"), id: 12 },
            { ...createEmptySportEntry('Removed'), id: 13 },
        ],
        culturals: [
            {
                id: 24,
                cultural_type: 'Pop Solo',
                venue: 'Auditorium',
                schedule: '',
                rubrics: [],
            },
        ],
        collaborator_ids: [],
        has_fee: false,
        restrict_departments: false,
    };
    const payload = prepareCompetitionEditPayload(form);
    assert.deepEqual(
        payload.sports.map((item) => item.id),
        [12],
    );
    assert.deepEqual(
        payload.culturals.map((item) => item.id),
        [24],
    );
    assert.deepEqual(payload.selected_sports, ["Chess (Men's)", 'New sport']);
    assert.equal(payload.enforce_template_selection, true);
    assert.equal(form.sports.length, 2);
    assert.deepEqual(prepareCompetitionCreatePayload(form).sports, payload.sports);
    assert.equal(
        prepareCompetitionEditPayload({ ...form, competition_ruleset: '' })
            .selected_sports,
        undefined,
    );
});

test('confirmation groups reflect the chosen suite after switching from Both to Sports', () => {
    assert.deepEqual(
        selectedSiklabGroups(catalog, selection, 'sports').map(
            (group) => group.id,
        ),
        ['sports'],
    );
    assert.deepEqual(
        selectedSiklabGroups(catalog, selection, 'cultural').map(
            (group) => group.id,
        ),
        ['special_events'],
    );
});
test('selector markup exposes grouped checkboxes and separate rules buttons without submitting', async () => {
    const { SiklabCategorySelector } =
        await import('../components/competition/siklab-category-selector.tsx');
    const before = structuredClone(selection);
    const html = renderToStaticMarkup(
        createElement(SiklabCategorySelector, {
            catalog,
            competitionKind: 'sports_and_cultural',
            selection,
            onChange() {},
        }),
    );
    assert.equal((html.match(/type="checkbox"/g) ?? []).length, 4);
    assert.equal((html.match(/aria-label="View rules for /g) ?? []).length, 4);
    assert.match(html, /2 of 4 selected/);
    for (const group of catalog.groups) assert.ok(html.includes(group.label));
    assert.match(html, /Select all shown/);
    assert.match(html, /SIKLAB Official Rules/);
    let buttonDepth = 0;
    for (const tag of html.matchAll(/<\/?button\b[^>]*>/g)) {
        buttonDepth += tag[0].startsWith('</') ? -1 : 1;
        assert.ok(
            buttonDepth >= 0 && buttonDepth <= 1,
            'buttons must be siblings',
        );
    }
    assert.equal(buttonDepth, 0);
    assert.deepEqual(selection, before);
});

test('confirmation renders selected categories under their reference groups and subgroups', async () => {
    const { SiklabSelectionSummary } =
        await import('../components/competition/siklab-category-selector.tsx');
    const html = renderToStaticMarkup(
        createElement(SiklabSelectionSummary, {
            catalog,
            competitionKind: 'sports_and_cultural',
            selection: {
                ...selection,
                selected_culturals: ['Pop Solo', 'Quiz Bowl'],
            },
        }),
    );
    assert.match(html, /Socio-Cultural Events/);
    assert.match(html, /Musical/);
    assert.match(html, /<li>Pop Solo<\/li>/);
    assert.match(html, /Special Events/);
    assert.doesNotMatch(html, /Call of Duty/);
});

test('rules source reference consolidates pages into one quiet link with a correct PDF destination', async () => {
    const { SiklabSourceReference } =
        await import('../components/competition/siklab-rules-dialog.tsx');
    const pages = [5, 3, 4, 3, 19];
    const html = renderToStaticMarkup(
        createElement(SiklabSourceReference, {
            pages,
            documentUrl: '/approved-rules.pdf',
        }),
    );

    assert.equal((html.match(/<a\b/g) ?? []).length, 1);
    assert.match(html, /href="\/approved-rules\.pdf#page=3"/);
    assert.match(html, /Source: approved proposal \(pages 3\u20135, 19\)/);
    assert.match(html, /text-muted-foreground/);
    assert.match(html, /opens in a new tab/);
    assert.doesNotMatch(html, /PDF page/);
    assert.deepEqual(pages, [5, 3, 4, 3, 19]);

    const single = renderToStaticMarkup(
        createElement(SiklabSourceReference, {
            pages: [19],
            documentUrl: '/approved-rules.pdf',
        }),
    );
    assert.match(single, /Source: approved proposal \(page 19\)/);
    assert.equal(
        renderToStaticMarkup(
            createElement(SiklabSourceReference, {
                pages: [],
                documentUrl: '/approved-rules.pdf',
            }),
        ),
        '',
    );
});

test('organization competition page renders a clean browser title', async () => {
    const { createInertiaApp } = await import('@inertiajs/react');
    const { default: Sports } =
        await import('../pages/organization/sports.tsx');
    const rendered = await createInertiaApp({
        page: {
            component: 'organization/sports',
            url: '/organization/sports',
            version: null,
            props: {
                auth: {
                    user: {
                        id: 1,
                        role: 'organization',
                        name: 'Test Organization',
                        department: 'CCS',
                        email: 'organization@example.test',
                    },
                    workspace: null,
                },
                flash: {},
                stats: {
                    tournaments: 0,
                    active: 0,
                    teams: 0,
                    matches: 0,
                    cultural: 0,
                },
            },
        },
        title: (title) => `${title} - CSPC EventHub`,
        resolve: () => Sports,
        render: renderToStaticMarkup,
        setup: ({ App, props }) => createElement(App, props),
    });
    assert.ok(
        rendered.head.some((tag) =>
            tag.includes('Competition - CSPC EventHub'),
        ),
    );
    assert.ok(
        rendered.head.every((tag) => !tag.includes('Competition Competitions')),
    );
    assert.match(rendered.body, /No Competitions Created Yet/);
});
