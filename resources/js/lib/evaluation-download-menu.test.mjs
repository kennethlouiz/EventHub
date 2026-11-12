import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import * as icons from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const modules = new Map();

function loadSource(filename) {
    if (modules.has(filename)) return modules.get(filename).exports;
    const module = { exports: {} };
    modules.set(filename, module);
    const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
        compilerOptions: {
            jsx: ts.JsxEmit.ReactJSX,
            module: ts.ModuleKind.CommonJS,
            esModuleInterop: true,
        },
    }).outputText;
    const sourceRequire = (specifier) => {
        if (specifier === 'lucide-react') return icons;
        if (!specifier.startsWith('@/') && !specifier.startsWith('.')) {
            return require(specifier);
        }
        const base = specifier.startsWith('@/')
            ? path.join(root, specifier.slice(2))
            : path.resolve(path.dirname(filename), specifier);
        const resolved = ['.ts', '.tsx', '/index.ts']
            .map((suffix) => base + suffix)
            .find(existsSync);
        assert.ok(resolved, `Unable to resolve ${specifier}`);
        return loadSource(resolved);
    };
    new Function('require', 'module', 'exports', compiled)(
        sourceRequire,
        module,
        module.exports,
    );
    return module.exports;
}

const { EvaluationDownloadMenu } = loadSource(
    path.join(root, 'components/events/evaluation-download-menu.tsx'),
);
const props = {
    eventId: 109,
    status: 'completed',
    hasForm: true,
    responsesCount: 3,
};

function elements(node) {
    if (Array.isArray(node)) return node.flatMap(elements);
    if (!node || typeof node !== 'object') return [];
    return [node, ...elements(node.props?.children)];
}

test('download menu offers four event-level exports with accessible labels and correct routes', () => {
    const links = elements(EvaluationDownloadMenu(props)).filter(
        (node) => node.type === 'a',
    );
    assert.deepEqual(
        links.map((link) => [link.props['aria-label'], link.props.href]),
        [
            [
                'Download summary PDF',
                '/organization/events/109/evaluations/export.pdf',
            ],
            [
                'Download summary CSV',
                '/organization/events/109/evaluations/export?summary=1',
            ],
            [
                'Download individual responses PDF',
                '/organization/events/109/evaluations/export.pdf?individual=1',
            ],
            [
                'Download individual responses CSV',
                '/organization/events/109/evaluations/export',
            ],
        ],
    );
    const html = renderToStaticMarkup(
        createElement(EvaluationDownloadMenu, props),
    );
    assert.match(html, /aria-haspopup="menu"/);
    assert.match(html, /type="button"/);
    assert.equal((html.match(/<button/g) ?? []).length, 1);
});

test('download availability requires a form and completion or submitted responses', () => {
    assert.equal(EvaluationDownloadMenu({ ...props, hasForm: false }), null);
    assert.equal(
        EvaluationDownloadMenu({
            ...props,
            status: 'published',
            responsesCount: 0,
        }),
        null,
    );
    assert.ok(
        EvaluationDownloadMenu({
            ...props,
            status: 'ongoing',
            responsesCount: 1,
        }),
    );
    assert.ok(EvaluationDownloadMenu({ ...props, responsesCount: 0 }));
});

test('evaluation page uses one download menu outside tabs and keeps event card navigation', () => {
    const page = readFileSync(
        path.join(root, 'pages/organization/evaluations.tsx'),
        'utf8',
    );
    assert.equal((page.match(/<EvaluationDownloadMenu\b/g) ?? []).length, 1);
    assert.ok(
        page.indexOf('<EvaluationDownloadMenu') <
            page.indexOf('<Tabs defaultValue='),
    );
    assert.doesNotMatch(
        page,
        /downloadEvaluations|downloadPdf|Download responses CSV|Download summary CSV|title="Download CSV"/,
    );
    assert.match(page, /selectEvent\(event.id\)/);
});
