import assert from 'node:assert/strict';
import test from 'node:test';
import {
    eventOccursOnDate,
    eventScheduleStatus,
    eventScheduleStatusLabel,
    formatEventSchedule,
    formatEventScheduleDetails,
    formatEventScheduleTime,
} from './event-datetime.ts';

const event = {
    schedule_mode: 'specific_days',
    start_datetime: '2026-11-17T08:00:00',
    end_datetime: '2026-11-20T16:30:00',
    schedule_days: [
        { date: '2026-11-20', start_time: '10:00:00', end_time: '16:30:00' },
        { date: '2026-11-17', start_time: '08:00:00', end_time: '12:00:00' },
    ],
};

test('specific event days occur only on selected calendar dates', () => {
    assert.equal(eventOccursOnDate(event, new Date(2026, 10, 17)), true);
    assert.equal(eventOccursOnDate(event, new Date(2026, 10, 20)), true);
    assert.equal(eventOccursOnDate(event, new Date(2026, 10, 18)), false);
    assert.equal(eventOccursOnDate(event, new Date(2026, 10, 19)), false);
});

test('continuous legacy schedules include intervening days and exclude a midnight end date', () => {
    const continuous = {
        start_datetime: '2026-11-17T08:00:00',
        end_datetime: '2026-11-20T00:00:00',
    };
    assert.equal(eventOccursOnDate(continuous, new Date(2026, 10, 18)), true);
    assert.equal(eventOccursOnDate(continuous, new Date(2026, 10, 19)), true);
    assert.equal(eventOccursOnDate(continuous, new Date(2026, 10, 20)), false);
});

test('schedule summaries enumerate separated dates without implying a continuous range', () => {
    const summary = formatEventSchedule(event);
    assert.match(summary, /November 17, 2026/);
    assert.match(summary, /November 20, 2026/);
    assert.doesNotMatch(summary, /November 18/);
    assert.equal(
        formatEventSchedule({
            schedule_mode: 'specific_days',
            schedule_days: [
                ...event.schedule_days,
                { date: '2026-12-01', start_time: '08:00', end_time: '12:00' },
                { date: '2026-12-10', start_time: '08:00', end_time: '12:00' },
            ],
        }).startsWith('4 scheduled days'),
        true,
    );
});

test('detail rows preserve every selected day and its own times in date order', () => {
    const rows = formatEventScheduleDetails(event);
    assert.equal(rows.length, 2);
    assert.match(rows[0], /Nov 17, 2026/);
    assert.match(rows[0], /8:00 AM/);
    assert.match(rows[1], /Nov 20, 2026/);
    assert.match(rows[1], /4:30 PM/);
    assert.equal(formatEventScheduleTime(event), 'Times vary by day');
    assert.match(
        formatEventScheduleTime(event, new Date(2026, 10, 20)),
        /10:00 AM/,
    );
});

test('current schedule state uses Manila time and identifies gaps and the next day', () => {
    const before = eventScheduleStatus(event, new Date('2026-11-16T23:00:00Z'));
    assert.equal(before.isActive, false);
    assert.equal(before.betweenDays, false);
    const active = eventScheduleStatus(event, new Date('2026-11-17T00:30:00Z'));
    assert.equal(active.isActive, true);
    assert.equal(active.betweenDays, false);
    const gap = eventScheduleStatus(event, new Date('2026-11-18T00:30:00Z'));
    assert.equal(gap.isActive, false);
    assert.equal(gap.betweenDays, true);
    assert.equal(gap.nextStart.getDate(), 20);
    const ended = eventScheduleStatus(event, new Date('2026-11-20T09:00:00Z'));
    assert.equal(ended.isActive, false);
    assert.equal(ended.betweenDays, false);
    assert.equal(ended.nextStart, null);
});

test('timestamp offsets are formatted in the app timezone', () => {
    const continuous = { start_datetime: '2026-11-17T23:00:00Z', end_datetime: '2026-11-18T03:00:00Z' };
    assert.match(formatEventSchedule(continuous), /November 18, 2026/);
    assert.match(formatEventScheduleTime(continuous), /7:00 AM/);
    assert.equal(eventScheduleStatus(continuous, new Date('2026-11-18T01:00:00Z')).isActive, true);
});

test('cancelled and draft event labels never change to the next scheduled day', () => {
    assert.equal(eventScheduleStatusLabel({ ...event, status: 'cancelled' }, 'Cancelled', new Date('2026-11-18T00:30:00Z')), 'Cancelled');
    assert.equal(eventScheduleStatusLabel({ ...event, status: 'draft' }, 'Draft', new Date('2026-11-18T00:30:00Z')), 'Draft');
});


test('ongoing gap badge names the next event day', () => {
    assert.equal(eventScheduleStatusLabel({ ...event, status: 'ongoing' }, 'Ongoing Now', new Date('2026-11-18T00:30:00Z')), 'Next: Nov 20');
});
