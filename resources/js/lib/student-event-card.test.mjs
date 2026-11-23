import assert from 'node:assert/strict';
import test from 'node:test';
import {
    getEventFeeLabel,
    getEventOrganizationNames,
    getStudentEventCardActions,
} from './event-registration.ts';

const event = {
    status: 'published',
    start_datetime: '2099-11-18T08:00:00+08:00',
    end_datetime: '2099-11-19T17:00:00+08:00',
    accepts_registrations: true,
    can_register: true,
    attendance_required: true,
    my_status: 'upcoming',
};

test('browse cards offer details without personal workspace or join actions', () => {
    assert.deepEqual(
        getStudentEventCardActions(
            { ...event, has_certificate: true, has_pending_evaluation: true },
            'browse',
        ),
        {
            attendance: false,
            certificate: false,
            evaluation: false,
            concluded: false,
            join: null,
        },
    );
});

test('my events attendance requires an upcoming registration and enabled attendance', () => {
    assert.equal(
        getStudentEventCardActions(event, 'my-events').attendance,
        true,
    );
    for (const data of [
        { ...event, attendance_required: false },
        { ...event, my_status: 'attended' },
        { ...event, my_status: 'missed' },
    ]) {
        assert.equal(
            getStudentEventCardActions(data, 'my-events').attendance,
            false,
        );
    }
});

test('evaluation and certificate actions follow the current student payload flags', () => {
    assert.equal(
        getStudentEventCardActions(
            { ...event, my_status: 'attended', has_certificate: true },
            'my-events',
        ).certificate,
        true,
    );
    assert.equal(
        getStudentEventCardActions(
            {
                ...event,
                my_status: 'missed',
                is_evaluated: true,
                has_certificate: false,
            },
            'my-events',
        ).certificate,
        false,
    );
    assert.equal(
        getStudentEventCardActions(
            { ...event, my_status: 'missed', has_pending_evaluation: true },
            'my-events',
        ).evaluation,
        true,
    );
    assert.equal(
        getStudentEventCardActions(
            { ...event, my_status: 'missed', has_pending_evaluation: true },
            'my-events',
        ).concluded,
        false,
    );
    assert.equal(
        getStudentEventCardActions(
            { ...event, my_status: 'missed' },
            'my-events',
        ).concluded,
        true,
    );
    assert.equal(
        getStudentEventCardActions(event, 'my-events').certificate,
        false,
    );
    assert.equal(
        getStudentEventCardActions(event, 'my-events').evaluation,
        false,
    );
});

test('recommendations keep manual closure deadline completion and eligibility blocking', () => {
    assert.equal(
        getStudentEventCardActions(event, 'recommendation').join,
        'available',
    );
    for (const data of [
        { ...event, accepts_registrations: false },
        { ...event, registration_deadline: '2000-11-17T17:00:00+08:00' },
        { ...event, registration_closed: true },
        { ...event, status: 'completed' },
        { ...event, end_datetime: '2000-11-19T17:00:00+08:00' },
    ]) {
        assert.equal(
            getStudentEventCardActions(data, 'recommendation').join,
            'closed',
        );
    }
    assert.equal(
        getStudentEventCardActions(
            { ...event, can_register: false },
            'recommendation',
        ).join,
        'ineligible',
    );
    assert.equal(
        getStudentEventCardActions(
            { ...event, can_register: false, accepts_registrations: false },
            'recommendation',
        ).join,
        'closed',
    );
    assert.equal(
        getStudentEventCardActions(event, 'recommendation').attendance,
        false,
    );
});

test('fee labels retain free exemption and effective paid pricing', () => {
    assert.equal(getEventFeeLabel({ fee: null }), 'Free');
    assert.equal(getEventFeeLabel({ fee: 0 }), 'Free');
    assert.equal(
        getEventFeeLabel({ fee: 200, is_fee_exempt: true }),
        'Fee Exempt',
    );
    assert.equal(getEventFeeLabel({ fee: 200 }), '₱200.00');
    assert.equal(
        getEventFeeLabel({ fee: 200, effective_fee: 125.5 }),
        '₱125.50',
    );
});

test('featured recommendations hide Join Event for registered and waitlisted students', () => {
    for (const registration_status of ['registered', 'waitlisted']) {
        assert.equal(
            getStudentEventCardActions(
                { ...event, is_featured: true, is_registered: true, registration_status },
                'recommendation',
            ).join,
            null,
        );
    }
});

test('host text includes unique collaborators and supports organization search', () => {
    const host = { id: 1, name: 'Student Council' };
    const collaborator = { id: 2, name: 'Computing Society' };
    assert.equal(
        getEventOrganizationNames({
            organization: host,
            collaborators: [host, collaborator],
        }),
        'Student Council, Computing Society',
    );
    assert.equal(
        getEventOrganizationNames({
            organization: null,
            collaborators: [collaborator],
        }),
        'Computing Society',
    );
    assert.equal(
        getEventOrganizationNames({ organization: null }),
        'CSPC Organization',
    );
});
