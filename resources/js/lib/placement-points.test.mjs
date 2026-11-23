import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { placementPointsSummary } from './placement-points.ts';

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
const { PlacementPointsSection } =
    await import('../components/competition/placement-points-section.tsx');
const { createEmptySportEntry, createEmptyCulturalEntry } =
    await import('./event-form-sections.ts');
const defaults = {
    Basketball: {
        champion: 25,
        first_runner_up: 20,
        second_runner_up: 15,
        participation: 5,
    },
};

function renderSection(overrides = {}) {
    return renderToStaticMarkup(
        createElement(PlacementPointsSection, {
            data: {
                competition_kind: 'sports',
                competition_ruleset: '',
                sports: [createEmptySportEntry('Basketball')],
                culturals: [],
            },
            defaults,
            templates: [],
            errors: {},
            setData() {},
            ...overrides,
        }),
    );
}

test('editor shows default values and reset control', () => {
    const html = renderSection();
    assert.match(html, /value="25"/);
    assert.match(html, /value="20"/);
    assert.match(html, /Default: 25 points/);
    assert.match(html, /Reset to defaults/);
    assert.equal((html.match(/type="number"/g) ?? []).length, 4);
});

test('editor preserves zero overrides and shows field validation errors', () => {
    const html = renderSection({
        data: {
            competition_kind: 'sports',
            sports: [
                {
                    ...createEmptySportEntry('Basketball'),
                    placement_points: { champion: 0 },
                },
            ],
            culturals: [],
        },
        errors: {
            'sports.0.placement_points.champion': 'Enter a whole number.',
        },
    });
    assert.match(html, /value="0"/);
    assert.match(html, /aria-invalid="true"/);
    assert.match(html, /Enter a whole number/);
});

test('pageant editor includes additional placements and permission controls disable inputs', () => {
    const html = renderSection({
        data: {
            competition_kind: 'cultural',
            sports: [],
            culturals: [createEmptyCulturalEntry('Pageant')],
        },
        defaults: {
            Pageant: {
                champion: 8,
                first_runner_up: 7,
                second_runner_up: 6,
                third_runner_up: 5,
                fourth_runner_up: 4,
                participation: 2,
            },
        },
        disabled: true,
    });
    assert.equal((html.match(/type="number"/g) ?? []).length, 6);
    assert.match(html, /<fieldset disabled=""/);
    assert.match(html, /4th Runner-Up/);
});

test('Swiss activities do not display placement configuration', () => {
    assert.equal(
        renderSection({
            data: {
                competition_kind: 'sports',
                sports: [
                    {
                        ...createEmptySportEntry('Chess'),
                        bracket_format: 'swiss',
                    },
                ],
                culturals: [],
            },
        }),
        '',
    );
});

test('contextual summary uses configured values including zero', () => {
    assert.equal(
        placementPointsSummary({
            champion: 0,
            first_runner_up: 8,
            participation: 1,
        }),
        'Champion: 0 pts · 1st Runner-Up: 8 pts · Participation: 1 pts',
    );
});
