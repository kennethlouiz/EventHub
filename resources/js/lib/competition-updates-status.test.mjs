import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const resources = new URL('../', import.meta.url);
registerHooks({
    resolve(specifier, context, next) {
        if (specifier.startsWith('@/')) {
            const path = specifier.slice(2);
            const extension = path.startsWith('components/') ? '.tsx' : '.ts';
            return next(new URL(path + extension, resources).href, context);
        }
        return next(specifier, context);
    },
    load(url, context, next) {
        if (url.startsWith(resources.href) && url.endsWith('.tsx')) {
            return {
                format: 'module',
                shortCircuit: true,
                source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
                    compilerOptions: {
                        jsx: ts.JsxEmit.ReactJSX,
                        module: ts.ModuleKind.ESNext,
                        target: ts.ScriptTarget.ESNext,
                    },
                }).outputText,
            };
        }
        return next(url, context);
    },
});

const { CompetitionUpdatesStatus } =
    await import('../components/competition/competition-updates-status.tsx');

function renderStatus(pending, blocked) {
    return renderToStaticMarkup(
        createElement(CompetitionUpdatesStatus, {
            blocked,
            pending,
            refresh() {},
        }),
    );
}

test('routine refreshes leave the status announcement empty', () => {
    for (const [pending, blocked] of [
        [false, false],
        [true, false],
        [false, true],
    ]) {
        const html = renderStatus(pending, blocked);
        assert.match(html, /<span role="status"><\/span>/);
        assert.doesNotMatch(html, /<button/);
    }
});

test('a refresh waiting on edits shows a status and a manual refresh action', () => {
    const html = renderStatus(true, true);
    assert.match(html, /role="status">Updates paused while you edit/);
    assert.match(html, /<button[^>]*type="button"/);
    assert.match(html, /Refresh now<\/button>/);
});
