import assert from 'node:assert/strict';
import test from 'node:test';
import {
    evaluationAnswerText,
    evaluationResponsePage,
    evaluationResponseRows,
} from './evaluation-responses.ts';

const rows = [
    {
        id: 1,
        submitted_at: '2026-11-12T20:00:00Z',
        student: { name: 'Ana', student_number: '10', department: 'CCS' },
        answers: [{ question_id: 3, answer_rating: 4, answer_text: null }],
    },
    {
        id: 2,
        submitted_at: '2026-11-12T21:00:00Z',
        student: { name: 'Ben', student_number: '2', department: 'CAS' },
        answers: [
            {
                question_id: 4,
                answer_rating: null,
                answer_text: 'More workshops',
            },
        ],
    },
    {
        id: 3,
        submitted_at: null,
        student: { name: null, department: null },
        answers: [],
    },
];
test('response table filters student identity and department and sorts dates and numeric student numbers', () => {
    assert.deepEqual(
        evaluationResponseRows(rows, '', 'all', 'submitted_at', 'desc').map(
            (row) => row.id,
        ),
        [2, 1, 3],
    );
    assert.deepEqual(
        evaluationResponseRows(rows, ' ANA ', 'CCS', 'name', 'asc').map(
            (row) => row.id,
        ),
        [1],
    );
    assert.equal(
        evaluationResponseRows(rows, 'CCS', 'CAS', 'name', 'asc').length,
        0,
    );
    assert.equal(
        evaluationResponseRows(rows, '2', 'all', 'name', 'asc')[0].id,
        2,
    );
    assert.deepEqual(
        evaluationResponseRows(rows, '', 'all', 'student_number', 'asc').map(
            (row) => row.id,
        ),
        [3, 2, 1],
    );
    assert.equal(rows[0].id, 1);
});
test('pagination clamps stale pages and handles all supported page sizes and empty results', () => {
    const many = Array.from({ length: 61 }, (_, id) => ({ ...rows[0], id }));
    for (const size of [10, 25, 50]) {
        assert.equal(evaluationResponsePage(many, 1, size).rows.length, size);
        assert.equal(
            evaluationResponsePage(many, 99, size).current,
            Math.ceil(61 / size),
        );
    }
    assert.deepEqual(evaluationResponsePage([], 4, 10), {
        current: 1,
        pages: 1,
        rows: [],
    });
});
test('response details show rating text and explicit skipped answers', () => {
    assert.equal(evaluationAnswerText(rows[0], 3), '4/5');
    assert.equal(evaluationAnswerText(rows[1], 4), 'More workshops');
    assert.equal(evaluationAnswerText(rows[2], 4), 'Not answered');
});

test('submission sorting compares instants across time zones with stable ties', () => {
    const sameInstant = [
        { ...rows[0], id: 4, submitted_at: '2026-11-12T20:00:00+08:00' },
        { ...rows[1], id: 5, submitted_at: '2026-11-12T12:00:00Z' },
        { ...rows[0], id: 6, submitted_at: '2026-11-12T13:00:00Z' },
    ];
    assert.deepEqual(
        evaluationResponseRows(
            sameInstant,
            '',
            'all',
            'submitted_at',
            'desc',
        ).map((row) => row.id),
        [6, 5, 4],
    );
    assert.equal(
        evaluationAnswerText(
            {
                ...rows[0],
                answers: [
                    { question_id: 7, answer_text: '   ', answer_rating: null },
                ],
            },
            7,
        ),
        'Not answered',
    );
});
