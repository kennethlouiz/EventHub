import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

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

async function renderComponent(Component, props, pageProps = {}) {
    const { createInertiaApp } = await import('@inertiajs/react');
    return createInertiaApp({
        page: {
            component: 'test/collaboration',
            url: '/organization/events/1',
            version: null,
            props: {
                auth: {
                    user: { id: 1, role: 'organization' },
                    collaborator_duty_options: [
                        {
                            id: 'attendance',
                            label: 'QR Attendance',
                            description: 'Scan attendees.',
                        },
                        {
                            id: 'participants',
                            label: 'Participants',
                            description: 'Manage payments.',
                        },
                    ],
                },
                ...pageProps,
            },
        },
        resolve: () => () => createElement(Component, props),
        render: renderToStaticMarkup,
        setup: ({ App, props: appProps }) => createElement(App, appProps),
    });
}
function find(tree, predicate) {
    if (!tree || typeof tree !== 'object') return;
    if (predicate(tree)) return tree;
    for (const child of [tree.props?.children].flat(Infinity)) {
        const match = find(child, predicate);
        if (match) return match;
    }
}
const data = {
    collaborator_ids: [2],
    collaborator_duties: { 2: ['attendance'] },
};
const organizations = [{ id: 2, name: 'Sports Council', acronym: 'SC' }];

test('upload payloads retain empty collaborator lists and empty duty selections', async () => {
    const { stripInactiveFormFields } =
        await import('./event-form-sections.ts');
    const payload = stripInactiveFormFields({
        category: 'academic',
        has_fee: false,
        ...data,
        collaborator_duties: { 2: [] },
    });
    assert.equal(payload.collaborator_ids, '[2]');
    assert.deepEqual(JSON.parse(payload.collaborator_duties), { 2: [] });
    const empty = stripInactiveFormFields({
        category: 'academic',
        has_fee: false,
        collaborator_ids: [],
        collaborator_duties: {},
    });
    assert.equal(empty.collaborator_ids, '[]');
    assert.equal(empty.collaborator_duties, '{}');
});

test('owner can choose duties per organization and removing selections clears their grants', async () => {
    const { EventFormCollaboratorsSection } =
        await import('../components/events/event-form-collaborators-section.tsx');
    const changes = [];
    let tree;
    function Capture() {
        tree = EventFormCollaboratorsSection({
            data,
            organizations,
            errors: {},
            setData: (...args) => changes.push(args),
        });
        return tree;
    }
    const rendered = await renderComponent(
        Capture,
        {},
        {
            event: {
                data: { event_access: { can_manage_collaborators: true } },
            },
        },
    );
    assert.match(rendered.body, /Sports Council duties/);
    assert.match(rendered.body, /QR Attendance/);
    const participantDuty = find(
        tree,
        (element) =>
            element.props?.checked === false &&
            element.props?.onCheckedChange &&
            element.props?.disabled === false,
    );
    participantDuty.props.onCheckedChange(true);
    assert.deepEqual(changes.pop(), [
        'collaborator_duties',
        { 2: ['attendance', 'participants'] },
    ]);
    find(
        tree,
        (element) => element.props?.children === 'Clear all',
    ).props.onClick();
    assert.deepEqual(changes.splice(0), [
        ['collaborator_ids', []],
        ['collaborator_duties', {}],
    ]);
    find(tree, (element) => element.props?.role === 'switch').props.onClick();
    assert.deepEqual(changes, [
        ['collaborator_ids', []],
        ['collaborator_duties', {}],
    ]);
});

test('collaborators cannot change organization assignments from the event form', async () => {
    const { EventFormCollaboratorsSection } =
        await import('../components/events/event-form-collaborators-section.tsx');
    const rendered = await renderComponent(
        EventFormCollaboratorsSection,
        {
            data,
            organizations,
            errors: {},
            setData() {
                throw new Error('must remain read only');
            },
        },
        {
            event: {
                data: { event_access: { can_manage_collaborators: false } },
            },
        },
    );
    assert.match(rendered.body, /<fieldset[^>]*disabled/);
    assert.match(rendered.body, /role="switch"[^>]*disabled/);
});

test('event access ceiling controls tabs for organization accounts and officers', async () => {
    const { useOfficerAccess } = await import('../hooks/use-officer-access.ts');
    let access;
    function Capture({ onAccess }) {
        onAccess(useOfficerAccess());
        return null;
    }
    const capture = {
        onAccess(value) {
            access = value;
        },
    };
    for (const property of ['event', 'selectedEvent']) {
        await renderComponent(Capture, capture, {
            [property]:
                property === 'event'
                    ? {
                          data: {
                              event_access: {
                                  effective_duties: ['attendance'],
                              },
                          },
                      }
                    : {
                          event_access: {
                              effective_duties: ['attendance'],
                          },
                      },
        });
        assert.equal(access.can('attendance'), true);
        assert.equal(access.can('participants'), false);
        assert.equal(access.can('receipt_templates'), false);
    }
    await renderComponent(Capture, capture, {
        auth: {
            user: { role: 'student' },
            workspace: { duties: ['attendance', 'participants'] },
        },
        event: { event_access: { effective_duties: ['attendance'] } },
    });
    assert.equal(access.isOfficer, true);
    assert.equal(access.can('participants'), false);
    await renderComponent(Capture, capture, {
        auth: {
            user: { role: 'student' },
            workspace: { duties: ['participants'] },
        },
    });
    assert.equal(access.can('participants'), true);
    assert.equal(access.can('attendance'), false);
});
