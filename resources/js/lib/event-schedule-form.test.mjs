import assert from 'node:assert/strict';
import test from 'node:test';
import { scheduleDayBounds } from './event-schedule-form.ts';

test('specific days derive bounds chronologically without adding gap dates', () => {
    const days = [
        { date: '2026-11-20', start_time: '10:00', end_time: '16:00' },
        { date: '2026-11-17', start_time: '08:00', end_time: '12:00' },
    ];
    assert.deepEqual(scheduleDayBounds(days), {
        start_datetime: '2026-11-17T08:00',
        end_datetime: '2026-11-20T16:00',
    });
    assert.equal(days[0].date, '2026-11-20');
    assert.equal(days.length, 2);
});

test('empty and unfinished rows do not produce invalid datetime bounds', () => {
    assert.deepEqual(scheduleDayBounds([]), {
        start_datetime: '',
        end_datetime: '',
    });
    assert.deepEqual(
        scheduleDayBounds([
            { date: '', start_time: '08:00', end_time: '17:00' },
        ]),
        {
            start_datetime: '',
            end_datetime: '',
        },
    );
});
