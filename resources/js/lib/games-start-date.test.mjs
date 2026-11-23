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
} from './event-form-sections.ts';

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
        if (url.startsWith(root.href) && /\.tsx?$/.test(url)) {
            return {
                format: 'module',
                shortCircuit: true,
                source: ts.transpileModule(
                    readFileSync(fileURLToPath(url), 'utf8'),
                    {
                        compilerOptions: {
                            jsx: ts.JsxEmit.ReactJSX,
                            module: ts.ModuleKind.ESNext,
                            target: ts.ScriptTarget.ESNext,
                        },
                    },
                ).outputText,
            };
        }
        return next(url, context);
    },
});
const { GamesStartDateField } =
    await import('../components/competition/games-start-date-field.tsx');
const { GamesStartSummary } =
    await import('../components/competition/games-start-summary.tsx');

function form(overrides = {}) {
    return {
        category: 'competition',
        competition_kind: 'sports',
        competition_ruleset: '',
        start_datetime: '2026-11-23T08:00',
        end_datetime: '2026-11-28T18:00',
        games_start_date: '2026-11-25',
        sports: [],
        culturals: [],
        collaborator_ids: [],
        ...overrides,
    };
}

test('games date survives create and edit serialization with clearing and omission kept distinct', () => {
    for (const prepare of [
        prepareCompetitionCreatePayload,
        prepareCompetitionEditPayload,
    ]) {
        assert.equal(prepare(form()).games_start_date, '2026-11-25');
        assert.equal(
            prepare(form({ games_start_date: '' })).games_start_date,
            null,
        );
        const omitted = form();
        delete omitted.games_start_date;
        assert.ok(!('games_start_date' in prepare(omitted)));
        assert.ok(
            !(
                'games_start_date' in
                prepare(form({ competition_kind: 'cultural' }))
            ),
        );
        assert.ok(
            !(
                'games_start_date' in
                prepare(form({ category: 'seminar', competition_kind: '' }))
            ),
        );
    }
});

test('games date editor shows the saved date bounds errors and permission state', () => {
    const html = renderToStaticMarkup(
        createElement(GamesStartDateField, {
            data: form(),
            setData() {},
            errors: { games_start_date: 'Adjust pending matches first.' },
            disabled: true,
        }),
    );
    assert.match(html, /type="date"/);
    assert.match(html, /value="2026-11-25"/);
    assert.match(html, /min="2026-11-23"/);
    assert.match(html, /max="2026-11-28"/);
    assert.match(html, /disabled=""/);
    assert.match(html, /aria-invalid="true"/);
    assert.match(html, /Adjust pending matches first/);
    assert.match(html, /record scores before games begin/);
});

test('cultural only competitions do not show a games start editor or summary', () => {
    const data = form({ competition_kind: 'cultural' });
    assert.equal(
        renderToStaticMarkup(
            createElement(GamesStartDateField, {
                data,
                errors: {},
                setData() {},
            }),
        ),
        '',
    );
    assert.equal(
        renderToStaticMarkup(createElement(GamesStartSummary, { event: data })),
        '',
    );
});

test('games summary shows a calendar date independently of event start and uses the legacy fallback', () => {
    const configured = renderToStaticMarkup(
        createElement(GamesStartSummary, { event: form() }),
    );
    assert.match(configured, /Games start: November 25, 2026/);
    assert.doesNotMatch(configured, /November 23/);
    const fallback = renderToStaticMarkup(
        createElement(GamesStartSummary, {
            event: form({ games_start_date: null }),
        }),
    );
    assert.match(fallback, /Games start: November 23, 2026/);
});
