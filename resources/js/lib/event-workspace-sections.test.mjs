import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { eventWorkspaceSections } from './event-workspace-sections.ts';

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
            const found = [
                base,
                base + '.tsx',
                base + '.ts',
                base + '/index.ts',
            ].find(
                (candidate) =>
                    existsSync(candidate) && statSync(candidate).isFile(),
            );
            if (found)
                return { url: pathToFileURL(found).href, shortCircuit: true };
        }
        return next(specifier, context);
    },
    load(url, context, next) {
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

const urls = {
    registrationForm: '/organization/events/116/registration-form',
    registrationResponses: '/organization/events/116/registration-responses',
    evaluationForm: '/organization/events/116/evaluation-form',
    evaluationResponses: '/organization/events/116/evaluation-responses',
};
const access = {
    registrationForm: true,
    registrationResponses: true,
    evaluation: true,
};
const sections = (overrides = {}) =>
    eventWorkspaceSections({
        currentUrl: '/organization/events/116',
        status: 'ongoing',
        urls,
        access,
        ...overrides,
    });

test('main sections open Form first and remain active on either inner route including query strings', () => {
    for (const section of ['registration', 'evaluation']) {
        for (const inner of ['Form', 'Responses']) {
            const result = sections({
                currentUrl: urls[section + inner] + '?search=sample',
            });
            assert.equal(result[section].isActive, true);
            assert.equal(result[section].href, urls[section + 'Form']);
            assert.deepEqual(
                result.innerLinks.map((item) => item.title),
                ['Form', 'Responses'],
            );
            assert.deepEqual(
                result.innerLinks.map((item) => item.isActive),
                inner === 'Form' ? [true, false] : [false, true],
            );
        }
    }
});

test('registration response-only officers enter Responses without gaining form access', () => {
    const result = sections({
        currentUrl: urls.registrationResponses,
        access: { ...access, registrationForm: false },
    });
    assert.equal(result.registration.href, urls.registrationResponses);
    assert.equal(result.registration.restricted, false);
    assert.equal(result.innerLinks[0].restricted, true);
    assert.equal(result.innerLinks[1].restricted, false);
    const formOnly = sections({
        currentUrl: urls.registrationForm,
        access: { ...access, registrationResponses: false },
    });
    assert.equal(formOnly.registration.href, urls.registrationForm);
    assert.equal(formOnly.innerLinks[1].restricted, true);
});

test('unassigned sections stay locked and unrelated pages do not show inner navigation', () => {
    const result = sections({
        access: {
            registrationForm: false,
            registrationResponses: false,
            evaluation: false,
        },
    });
    assert.equal(result.registration.restricted, true);
    assert.equal(result.evaluation.restricted, true);
    assert.equal(result.section, null);
    assert.deepEqual(result.innerLinks, []);
    assert.equal(
        sections({ currentUrl: '/organization/events/999/registration-form' })
            .section,
        null,
    );
});

test('evaluation inner navigation respects existing event lifecycle availability', () => {
    for (const status of ['published', 'ongoing', 'completed'])
        assert.equal(
            sections({ currentUrl: urls.evaluationResponses, status }).section,
            'Evaluation',
        );
    for (const status of ['draft', 'cancelled'])
        assert.deepEqual(
            sections({ currentUrl: urls.evaluationResponses, status })
                .innerLinks,
            [],
        );
});

async function renderPage(Component, props) {
    const { createInertiaApp } = await import('@inertiajs/react');
    return createInertiaApp({
        page: {
            component: 'test/workspace',
            url: urls.evaluationResponses,
            version: null,
            props,
        },
        resolve: () => Component,
        render: renderToStaticMarkup,
        setup: ({ App, props: appProps }) => createElement(App, appProps),
    });
}

test('inner navigation uses accessible route links and shows the assigned and active views', async () => {
    const { EventSectionNav } =
        await import('../components/events/event-section-nav.tsx');
    const result = sections({
        currentUrl: urls.registrationResponses,
        access: { ...access, registrationForm: false },
    });
    const rendered = await renderPage(EventSectionNav, {
        section: result.section,
        links: result.innerLinks,
    });
    assert.match(rendered.body, /aria-label="Registration sections"/);
    assert.match(rendered.body, /overflow-x-auto/);
    assert.match(
        rendered.body,
        /<a\b(?=[^>]*href="\/organization\/events\/116\/registration-responses")(?=[^>]*aria-current="page")[^>]*>/,
    );
    assert.match(rendered.body, /Not assigned/);
    assert.doesNotMatch(rendered.body, /role="tab"/);
});

const selected = {
    id: 116,
    title: 'Feedback event',
    status: 'ongoing',
    form: {
        id: 5,
        title: 'Feedback',
        description: null,
        is_active: false,
        questions: [],
        aggregates: [],
        responses: [],
    },
};

function findElement(tree, predicate) {
    if (!tree || typeof tree !== 'object') return undefined;
    if (predicate(tree)) return tree;
    for (const child of [tree.props?.children].flat(Infinity)) {
        const found = findElement(child, predicate);
        if (found) return found;
    }
}

test('shared evaluation console keeps response controls and only requests event redirects inside the workspace', async () => {
    const { EvaluationConsole } =
        await import('../components/events/evaluation-console.tsx');
    const { router } = await import('@inertiajs/react');
    const original = router.patch;
    const calls = [];
    router.patch = (...args) => calls.push(args);
    try {
        for (const workspace of [false, true]) {
            const tree = EvaluationConsole({
                selected,
                averageRating: 4,
                workspace,
            });
            const checkbox = findElement(
                tree,
                (node) => typeof node.props?.onCheckedChange === 'function',
            );
            checkbox.props.onCheckedChange(true);
            assert.equal(
                calls.at(-1)[0],
                '/organization/events/116/evaluations/status',
            );
            assert.deepEqual(
                calls.at(-1)[1],
                workspace
                    ? { is_active: true, return_to: 'event' }
                    : { is_active: true },
            );
            const rendered = await renderPage(EvaluationConsole, {
                selected,
                averageRating: 4,
                workspace,
            });
            assert.match(rendered.body, /Accept Responses/);
            assert.match(rendered.body, /4 \/ 5/);
            assert.match(rendered.body, /Summary/);
            assert.match(rendered.body, /Individual/);
            if (workspace)
                assert.doesNotMatch(rendered.body, /Manage evaluation form/);
            else assert.match(rendered.body, /Manage evaluation form/);
        }
    } finally {
        router.patch = original;
    }
});

test('evaluation response viewing without a form displays an empty state', async () => {
    const { EvaluationConsole } =
        await import('../components/events/evaluation-console.tsx');
    const rendered = await renderPage(EvaluationConsole, {
        selected: { ...selected, form: null },
        averageRating: null,
        workspace: true,
    });
    assert.match(rendered.body, /No evaluation form yet/);
    assert.doesNotMatch(rendered.body, /Accept Responses/);
});
