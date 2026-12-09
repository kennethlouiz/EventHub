import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import { withAdminAttention } from './admin-realtime.ts';

const require = createRequire(import.meta.url);
const sidebar = new Proxy({}, { get: (_, name) => String(name) });
const compiled = ts.transpileModule(
    readFileSync(
        new URL('../components/nav-main.tsx', import.meta.url),
        'utf8',
    ),
    {
        compilerOptions: {
            jsx: ts.JsxEmit.ReactJSX,
            module: ts.ModuleKind.CommonJS,
        },
    },
).outputText;
const module = { exports: {} };
new Function('require', 'module', 'exports', compiled)(
    (name) => {
        if (name === '@inertiajs/react') return { Link: 'a' };
        if (name === '@/components/ui/sidebar') return sidebar;
        if (name === '@/hooks/use-current-url')
            return { useCurrentUrl: () => ({ isCurrentUrl: () => false }) };
        return require(name);
    },
    module,
    module.exports,
);

function elements(node) {
    if (Array.isArray(node)) return node.flatMap(elements);
    if (!node || typeof node !== 'object') return [];
    return [node, ...elements(node.props?.children)];
}
const items = [
    { title: 'Organizations', href: '/admin/organizations' },
    { title: 'Events', href: '/admin/events' },
];

test('pending counts render badges, collapsed indicators and accessible tooltips for both tabs', () => {
    const nodes = elements(
        module.exports.NavMain({
            items: withAdminAttention(items, {
                pendingEvents: 3,
                pendingOrganizations: 2,
            }),
        }),
    );
    assert.deepEqual(
        nodes
            .filter((node) => node.type === 'SidebarMenuBadge')
            .map((node) => node.props.children),
        [2, 3],
    );
    assert.equal(
        nodes.filter((node) =>
            node.props.className?.includes(
                'group-data-[collapsible=icon]:block',
            ),
        ).length,
        2,
    );
    assert.deepEqual(
        nodes
            .filter((node) => node.type === 'SidebarMenuButton')
            .map((node) => node.props.tooltip.children),
        [
            'Organizations: 2 pending organization registrations',
            'Events: 3 events awaiting verification',
        ],
    );
    assert.equal(
        nodes.filter((node) => node.props['aria-live'] === 'polite').length,
        2,
    );
});

test('zero pending counts hide visual badges and collapsed dots', () => {
    const nodes = elements(
        module.exports.NavMain({
            items: withAdminAttention(items, {
                pendingEvents: 0,
                pendingOrganizations: 0,
            }),
        }),
    );
    assert.equal(
        nodes.filter((node) => node.type === 'SidebarMenuBadge').length,
        0,
    );
    assert.equal(
        nodes.filter((node) =>
            node.props.className?.includes(
                'group-data-[collapsible=icon]:block',
            ),
        ).length,
        0,
    );
    assert.deepEqual(
        nodes
            .filter((node) => node.type === 'a')
            .map((node) => node.props.href),
        ['/admin/organizations', '/admin/events'],
    );
});
