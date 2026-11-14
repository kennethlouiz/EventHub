import assert from 'node:assert/strict';
import test from 'node:test';
import { choiceAnswer, otherAnswerError } from './registration-answers.ts';
import { formDrafts } from './form-builder.ts';

test('checkbox choices and Other text preserve commas', () => {
    assert.deepEqual(
        choiceAnswer(['Art, design'], {
            selected: true,
            text: '  Music, dance  ',
        }),
        {
            selected_options: ['Art, design'],
            other_selected: true,
            other_text: 'Music, dance',
        },
    );
});

test('radio Other answers contain no regular choices', () => {
    assert.deepEqual(
        choiceAnswer('', { selected: true, text: 'Something else' }),
        {
            selected_options: [],
            other_selected: true,
            other_text: 'Something else',
        },
    );
});

test('deselecting Other discards its stale text', () => {
    assert.deepEqual(
        choiceAnswer('A', { selected: false, text: 'Discard me' }),
        {
            selected_options: ['A'],
            other_selected: false,
            other_text: null,
        },
    );
    assert.equal(otherAnswerError({ selected: false, text: '' }), undefined);
});

test('selected Other requires text within the character limit', () => {
    assert.ok(otherAnswerError({ selected: true, text: '  ' }));
    assert.ok(otherAnswerError({ selected: true, text: 'x'.repeat(1001) }));
    assert.equal(
        otherAnswerError({ selected: true, text: 'x'.repeat(1000) }),
        undefined,
    );
    assert.equal(
        otherAnswerError({ selected: true, text: 'Valid' }),
        undefined,
    );
});

test('saved Other configuration survives form draft restoration', () => {
    const question = { id: 1, question_text: 'Interests', type: 'checkbox', options: ['A', 'B'], is_required: true, allows_other: true, order: 0 };
    assert.equal(formDrafts([question], []).questions[0].allows_other, true);
    const legacyQuestion = { ...question };
    delete legacyQuestion.allows_other;
    assert.equal(formDrafts([legacyQuestion], []).questions[0].allows_other, false);
});
