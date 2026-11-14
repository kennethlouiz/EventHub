import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { transformSync } from 'esbuild';
import * as icons from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
    registrationAnswerParts,
    registrationQuestionTypeLabel,
    responsePercentage,
} from './registration-responses.ts';

function loadComponent(relativePath) {
    const sourceUrl = new URL(relativePath, import.meta.url);
    const sourceRequire = createRequire(sourceUrl);
    const code = transformSync(readFileSync(sourceUrl, 'utf8'), {
        loader: 'tsx',
        jsx: 'automatic',
        format: 'cjs',
    }).code;
    const module = { exports: {} };
    const resolve = (name) =>
        name === 'lucide-react'
            ? icons
            : name.startsWith('@/')
              ? sourceRequire(
                    fileURLToPath(
                        new URL('../' + name.slice(2) + '.ts', import.meta.url),
                    ),
                )
              : sourceRequire(name);
    new Function('require', 'module', 'exports', code)(
        resolve,
        module,
        module.exports,
    );
    return module.exports;
}

test('Other is separated from regular choices without splitting punctuation', () => {
    const answer = {
        answer_text: 'Art, design, Other: Music, dance',
        selected_options: ['Art, design', 'Other: Music, dance'],
        other_text: 'Music, dance',
    };
    assert.deepEqual(registrationAnswerParts(answer), {
        choices: ['Art, design'],
        otherText: 'Music, dance',
        text: answer.answer_text,
        hasAnswer: true,
    });
    assert.equal(answer.selected_options.length, 2);
});

test('ordinary Other options and identical explicit choice labels remain regular choices', () => {
    assert.deepEqual(
        registrationAnswerParts({
            answer_text: 'Other',
            selected_options: ['Other'],
            other_text: null,
        }).choices,
        ['Other'],
    );
    assert.deepEqual(
        registrationAnswerParts({
            answer_text: 'Other: Music, Other: Music',
            selected_options: ['Other: Music', 'Other: Music'],
            other_text: 'Music',
        }).choices,
        ['Other: Music'],
    );
    assert.equal(registrationAnswerParts().hasAnswer, false);
});

test('summary percentages handle no answers and expose readable question labels', () => {
    assert.equal(responsePercentage(0, 0), 0);
    assert.equal(responsePercentage(1, 3), 33);
    assert.equal(responsePercentage(3, 1), 100);
    assert.equal(registrationQuestionTypeLabel('checkbox'), 'Checkboxes');
    assert.equal(
        registrationQuestionTypeLabel('multiple_choice'),
        'Multiple choice',
    );
});

test('attendance day options render a readable date and time without broken separators', () => {
    const { ScheduleDayLabel } = loadComponent(
        '../components/attendance/schedule-day-label.tsx',
    );
    const html = renderToStaticMarkup(
        createElement(ScheduleDayLabel, {
            day: { date: '2026-11-17', start_time: '08:00', end_time: '17:00' },
        }),
    );
    assert.match(html, /Nov 17, 2026/);
    assert.match(html, /8:00 AM/);
    assert.match(html, /5:00 PM/);
    assert.doesNotMatch(html, /\?/);
});

test('individual answers render long Other text separately and escape user content', () => {
    const { RegistrationAnswerContent } = loadComponent(
        '../components/events/registration-answer-content.tsx',
    );
    const other =
        'Music, dance and drama. '.repeat(40) + '<script>alert(1)</script>';
    const html = renderToStaticMarkup(
        createElement(RegistrationAnswerContent, {
            type: 'checkbox',
            answer: {
                answer_text: 'Arts, Other: ' + other,
                selected_options: ['Arts', 'Other: ' + other],
                other_text: other,
            },
        }),
    );
    assert.match(html, /Other response/);
    assert.match(html, /Arts/);
    assert.equal(html.split('Music, dance and drama.').length - 1, 40);
    assert.match(html, /&lt;script&gt;/);
    assert.doesNotMatch(html, /<script>/);
});

test('missing individual answers show a clear empty state', () => {
    const { RegistrationAnswerContent } = loadComponent(
        '../components/events/registration-answer-content.tsx',
    );
    assert.match(
        renderToStaticMarkup(
            createElement(RegistrationAnswerContent, { type: 'text' }),
        ),
        /No answer provided/,
    );
});
