import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import * as catalogHelpers from './academic-catalog.ts';
import * as scrolling from './scroll-to-results.ts';

const require = createRequire(import.meta.url);
const catalog = {
    colleges: [
        {
            id: 1,
            code: 'NEW',
            name: 'New College',
            is_active: true,
            aliases: [],
        },
    ],
    programs: [
        {
            id: 2,
            code: 'BSNew',
            name: 'New Program',
            is_active: true,
            aliases: [],
            year_levels: ['1st'],
            sections: ['A'],
            colleges: [],
        },
    ],
};
const pagination = {
    data: [],
    meta: { current_page: 3, last_page: 3, total: 0, per_page: 10 },
    links: [],
};
const componentStubs = new Proxy(
    { __esModule: true },
    { get: (target, name) => (name === '__esModule' ? true : String(name)) },
);

function elements(node) {
    if (Array.isArray(node)) return node.flatMap(elements);
    if (!node || typeof node !== 'object') return [];
    return [node, ...elements(node.props?.children)];
}

function textContent(node) {
    if (Array.isArray(node)) return node.map(textContent).join('');
    if (node === null || node === undefined || typeof node === 'boolean')
        return '';
    return typeof node === 'object'
        ? textContent(node.props?.children)
        : String(node);
}

function pageHarness(page, props = {}) {
    const slots = [];
    const visits = [];
    const deletions = [];
    const frames = [];
    const scrolls = [];
    let hook = 0;
    const react = {
        useState(initial) {
            const index = hook++;
            if (!(index in slots)) slots[index] = initial;
            return [
                slots[index],
                (value) => {
                    slots[index] =
                        typeof value === 'function'
                            ? value(slots[index])
                            : value;
                },
            ];
        },
        useRef(initial) {
            const index = hook++;
            return (slots[index] ??= { current: initial });
        },
        useMemo: (compute) => compute(),
        useEffect() {},
    };
    const router = {
        get: (url, query, options) => visits.push({ url, query, options }),
        delete: (url, options) => deletions.push({ url, options }),
    };
    const sourceRequire = (name) => {
        if (name === 'react') return react;
        if (name === '@inertiajs/react') return { Head: 'Head', router };
        if (name === '@/hooks/use-academic-catalog')
            return {
                useAcademicCatalog: () => catalog,
                useDepartmentCatalog: () => ({
                    getAllDepartments: () => [],
                    getOrganizationAffiliationLabel: () => '',
                }),
            };
        if (name === '@/lib/scroll-to-results') return scrolling;
        if (name === '@/lib/academic-catalog') return catalogHelpers;
        if (name === '@/config/department-colors')
            return {
                getDepartmentColors: () => ({ className: '' }),
                getDepartmentHexColor: () => '#123456',
            };
        if (name.startsWith('@/actions/'))
            return new Proxy(
                {},
                {
                    get: (_, action) => ({
                        url: (id) =>
                            `/admin/${action === 'destroyCollege' ? 'colleges' : 'programs'}/${id ?? ''}`,
                    }),
                },
            );
        if (name.startsWith('@/') || name === 'lucide-react')
            return componentStubs;
        return require(name);
    };
    const compiled = ts.transpileModule(
        readFileSync(
            new URL(`../pages/admin/${page}.tsx`, import.meta.url),
            'utf8',
        ),
        {
            compilerOptions: {
                jsx: ts.JsxEmit.ReactJSX,
                module: ts.ModuleKind.CommonJS,
                esModuleInterop: true,
            },
        },
    ).outputText;
    const module = { exports: {} };
    new Function('require', 'module', 'exports', compiled)(
        sourceRequire,
        module,
        module.exports,
    );

    globalThis.window = {
        requestAnimationFrame: (callback) => frames.push(callback),
        matchMedia: () => ({ matches: false }),
    };
    return {
        visits,
        deletions,
        frames,
        scrolls,
        render() {
            hook = 0;
            const tree = module.exports.default({
                events: pagination,
                organizations: pagination,
                departmentCounts: {},
                stats: {
                    total: 0,
                    pending: 0,
                    ongoing: 0,
                    completed: 0,
                    cancelled: 0,
                },
                filters: {},
                ...props,
            });
            for (const node of elements(tree)) {
                if (node.props.ref)
                    node.props.ref.current = {
                        scrollIntoView: (options) => scrolls.push(options),
                    };
            }
            return elements(tree);
        },
        flushFrames() {
            frames.splice(0).forEach((callback) => callback());
        },
    };
}

for (const page of ['events', 'organizations']) {
    test(`${page} summary cards apply filters before scrolling to empty results and support repeated activation`, () => {
        const h = pageHarness(page);
        try {
            const cards = h
                .render()
                .filter((node) => node.props.role === 'button');
            assert.equal(cards.length, page === 'events' ? 5 : 4);
            const remoteCards = page === 'events' ? cards : cards.slice(0, 3);
            for (const card of [...remoteCards, remoteCards[0]]) {
                assert.equal(card.props.tabIndex, 0);
                assert.equal(typeof card.props.onKeyDown, 'function');
                card.props.onClick();
                assert.equal(h.frames.length, 0);
                const visit = h.visits.at(-1);
                assert.equal(visit.query.page, undefined);
                assert.equal(visit.options.preserveScroll, true);
                visit.options.onSuccess();
                h.render();
                h.flushFrames();
            }
            assert.equal(h.scrolls.length, remoteCards.length + 1);
            assert.equal(
                h.visits[1].query[
                    page === 'events' ? 'verification' : 'status'
                ],
                'pending',
            );
            const search = h.render().find((node) => node.type === 'form');
            search.props.onSubmit({ preventDefault() {} });
            h.visits.at(-1).options.onSuccess();
            assert.equal(h.frames.length, 0);
        } finally {
            delete globalThis.window;
        }
    });
}

test('update requests card scrolls after switching tabs and scrolls again when already selected', () => {
    const h = pageHarness('organizations');
    try {
        for (let attempt = 0; attempt < 2; attempt++) {
            h.render()
                .filter((node) => node.props.role === 'button')[3]
                .props.onClick();
            const nodes = h.render();
            assert.ok(nodes.some((node) => node.props.ref));
            h.flushFrames();
        }
        assert.equal(h.scrolls.length, 2);
        assert.equal(h.visits.length, 0);
    } finally {
        delete globalThis.window;
    }
});

test('catalog uses admin spacing and requires confirmation before deleting a college', () => {
    const h = pageHarness('academic-catalog');
    try {
        let nodes = h.render();
        assert.ok(
            nodes.some((node) =>
                ['mx-auto', 'w-full', 'max-w-7xl', 'p-4', 'md:p-8'].every(
                    (name) => node.props.className?.split(' ').includes(name),
                ),
            ),
        );
        nodes
            .find((node) => node.props['aria-label'] === 'Delete New College')
            .props.onClick();
        nodes = h.render();
        assert.equal(h.deletions.length, 0);
        nodes
            .find(
                (node) =>
                    textContent(node) === 'Delete permanently' &&
                    node.props.onClick,
            )
            .props.onClick();
        assert.equal(h.deletions[0].url, '/admin/colleges/1');
        assert.equal(
            h
                .render()
                .find(
                    (node) =>
                        textContent(node) === 'Deleting…' && node.props.onClick,
                ).props.disabled,
            true,
        );
        h.deletions[0].options.onError({
            deletion: 'Deactivate this college instead.',
        });
        h.deletions[0].options.onFinish();
        assert.equal(
            textContent(h.render().find((node) => node.props.role === 'alert')),
            'Deactivate this college instead.',
        );
    } finally {
        delete globalThis.window;
    }
});

test('unassigned programs retain edit and delete actions', () => {
    const h = pageHarness('academic-catalog');
    try {
        h.render()
            .find(
                (node) =>
                    textContent(node) === 'Programs' && node.props.onClick,
            )
            .props.onClick();
        let nodes = h.render();
        assert.ok(
            nodes.some((node) => textContent(node) === 'Unassigned programs'),
        );
        assert.ok(
            nodes.some(
                (node) => node.props['aria-label'] === 'Edit New Program',
            ),
        );
        nodes
            .find((node) => node.props['aria-label'] === 'Delete New Program')
            .props.onClick();
        nodes = h.render();
        nodes
            .find(
                (node) =>
                    textContent(node) === 'Delete permanently' &&
                    node.props.onClick,
            )
            .props.onClick();
        assert.equal(h.deletions[0].url, '/admin/programs/2');
        h.deletions[0].options.onSuccess();
        h.deletions[0].options.onFinish();
        assert.equal(
            h.render().find((node) => node.type === 'Dialog').props.open,
            false,
        );
    } finally {
        delete globalThis.window;
    }
});
