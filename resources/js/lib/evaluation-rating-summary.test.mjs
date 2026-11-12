import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(
    new URL(
        '../components/events/evaluation-rating-summary.tsx',
        import.meta.url,
    ),
    'utf8',
);
const compiled = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.ESNext },
}).outputText;
const moduleSource =
    'import React from ' +
    JSON.stringify(pathToFileURL(require.resolve('react')).href) +
    ';\n' +
    compiled;
const { EvaluationRatingSummary } = await import(
    'data:text/javascript;base64,' +
        Buffer.from(moduleSource).toString('base64')
);
const rating = {
    question_id: 1,
    question_text: 'Registration <procedure>',
    type: 'rating',
    section_label: 'Event experience',
    rating_counts: { 5: 2, 4: 1, 3: 0, 2: 0, 1: 1 },
    average_rating: 3.8,
};

test('rating table shows each score count answered and unanswered totals with accessible headings', () => {
    const html = renderToStaticMarkup(
        createElement(EvaluationRatingSummary, {
            aggregates: [
                rating,
                {
                    ...rating,
                    question_id: 2,
                    type: 'text',
                    question_text: 'Comments',
                },
            ],
            responsesCount: 5,
            download: null,
        }),
    );
    assert.match(html, /Registration &lt;procedure&gt;/);
    assert.match(html, /Event experience/);
    assert.match(html, /scope="col"[^>]*>5<\/th>/);
    assert.match(html, /scope="row"/);
    assert.match(html, />3.8<\/td>/);
    assert.doesNotMatch(html, /Comments/);
    assert.equal((html.match(/<td/g) ?? []).length, 8);
});
test('empty rating results show zero counts and a clear no-responses message', () => {
    const html = renderToStaticMarkup(
        createElement(EvaluationRatingSummary, {
            aggregates: [
                { ...rating, rating_counts: {}, average_rating: null },
            ],
            responsesCount: 0,
            download: null,
        }),
    );
    assert.match(html, /No evaluations submitted yet/);
    assert.equal((html.match(/>0<\/td>/g) ?? []).length, 7);
});
