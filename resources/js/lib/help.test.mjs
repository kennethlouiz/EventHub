import assert from 'node:assert/strict';
import test from 'node:test';
import { filterHelpItems, helpAudienceForPage } from './help.ts';

const question = {
    id: 'evaluation',
    category: 'Evaluations',
    question: 'When can I evaluate?',
    answer: 'Registration is required.',
    steps: ['Wait for the event to start.'],
    tip: 'Ask the organizer to check attendance.',
    action: { label: 'Open feedback' },
};
const workflow = {
    id: 'workflow-evaluation',
    number: 6,
    category: 'Evaluations',
    title: 'Submit feedback',
    prerequisite: 'Recorded attendance and accepting responses are required.',
    result: 'A certificate record is issued.',
};

test('search matches answers, steps, tips, and action labels without case or space sensitivity', () => {
    for (const query of [
        ' REGISTRATION ',
        'EVENT TO START',
        'organizer',
        'feedback',
    ]) {
        assert.deepEqual(filterHelpItems([question], query, 'all'), [question]);
    }
});

test('workflow search includes prerequisites and results and keeps original step numbers', () => {
    const steps = [
        {
            ...workflow,
            id: 'first',
            number: 1,
            prerequisite: 'Start here',
            result: 'Ready',
        },
        workflow,
    ];
    assert.deepEqual(
        filterHelpItems(steps, 'recorded attendance', 'all').map(
            (step) => step.number,
        ),
        [6],
    );
    assert.equal(
        filterHelpItems([workflow], 'certificate', 'Evaluations')[0],
        workflow,
    );
});

test('category and query apply together, including empty search and no results', () => {
    assert.deepEqual(filterHelpItems([question], '', 'Evaluations'), [
        question,
    ]);
    assert.deepEqual(
        filterHelpItems([question], 'attendance', 'Certificates'),
        [],
    );
    assert.deepEqual(filterHelpItems([question], 'no such guide', 'all'), []);
    assert.deepEqual(filterHelpItems([], '', 'all'), []);
});

test('help defaults follow the originating page rather than a lingering workspace session', () => {
    assert.equal(
        helpAudienceForPage('student', true, '/organization/events/12'),
        'officer',
    );
    assert.equal(
        helpAudienceForPage('student', true, '/student/events'),
        'student',
    );
    assert.equal(
        helpAudienceForPage('student', true, '/settings/profile'),
        'student',
    );
    assert.equal(helpAudienceForPage('student', true, '/help'), 'student');
    assert.equal(
        helpAudienceForPage(
            'student',
            true,
            '/help?audience=officer',
            'officer',
        ),
        'officer',
    );
    assert.equal(
        helpAudienceForPage('student', false, '/organization/events'),
        'student',
    );
    assert.equal(
        helpAudienceForPage('organization', false, '/organization/events'),
        'organization',
    );
    assert.equal(helpAudienceForPage('admin', false, '/admin/events'), 'admin');
});
