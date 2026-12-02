/* global __ENV */

import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import exec from 'k6/execution';
import http from 'k6/http';
import { Counter, Rate } from 'k6/metrics';

const target = (__ENV.BASE_URL || 'http://127.0.0.1:18080').replace(/\/$/, '');
const mode = __ENV.MODE || 'smoke';
const eventId = __ENV.EVENT_ID;
const runId = __ENV.RUN_ID;
const eventPath = `/student/events/${eventId}`;
const fixtureTitle = 'LOAD TEST EVENT - DO NOT DELETE';

if (!/^https?:\/\/[\w.-]+(?::\d+)?$/.test(target) || !/^[1-9]\d*$/.test(eventId ?? '')) {
    throw new Error('Set EVENT_ID to the ID printed by StressTestSeeder and BASE_URL to your test server origin.');
}

function readStudents(path) {
    return open(path).trim().split(/\r?\n/).slice(1).map((row) => {
        const [email, password] = row.split(',');
        return { email, password };
    });
}

const browsingStudents = new SharedArray('registered students', () => {
    const freshEmails = new Set(readStudents('./Fixtures/spike_students.csv').map(({ email }) => email));
    return readStudents('./Fixtures/students.csv').filter(({ email }) => !freshEmails.has(email));
});
const registrationStudents = new SharedArray('unregistered students', () => readStudents('./Fixtures/spike_students.csv'));
const verifiedRegistrations = new Counter('verified_registrations');
const successfulJourneys = new Rate('successful_browsing_journeys');

function integerOption(name, fallback, max) {
    const value = Number(__ENV[name] ?? fallback);
    if (!Number.isInteger(value) || value < 1 || value > max) {
        throw new Error(`${name} must be an integer between 1 and ${max}.`);
    }
    return value;
}

const peakVUs = integerOption('PEAK_VUS', browsingStudents.length, browsingStudents.length);
const burstUsers = integerOption('BURST_USERS', registrationStudents.length, registrationStudents.length);
const fixedUsers = mode === 'fixed' ? integerOption('FIXED_USERS', 10, browsingStudents.length) : 10;
const holdSeconds = integerOption('HOLD_SECONDS', 60, 900);
const rampSeconds = integerOption('RAMP_SECONDS', 20, 300);
const loadLevels = [...new Set([Math.ceil(peakVUs / 4), Math.ceil(peakVUs / 2), peakVUs])];
const phases = [
    ...loadLevels.map((vus) => ({ vus, name: `${vus}_vus` })),
    { vus: loadLevels[0], name: 'recovery' },
];

const profiles = {
    smoke: {
        scenario: { executor: 'shared-iterations', vus: 1, iterations: 1, exec: 'browse' },
        thresholds: { checks: ['rate==1'] },
    },
    fixed: {
        scenario: { executor: 'constant-vus', vus: fixedUsers, duration: '300s', gracefulStop: '30s', exec: 'browse' },
        thresholds: {
            successful_browsing_journeys: ['rate>0.99'],
            'http_req_duration{traffic:browse}': ['p(95)<1000'],
        },
    },
    stress: {
        scenario: {
            executor: 'ramping-vus',
            exec: 'browse',
            startVUs: 0,
            stages: phases.flatMap(({ vus }) => [
                { duration: `${rampSeconds}s`, target: vus },
                { duration: `${holdSeconds}s`, target: vus },
            ]),
        },
        thresholds: {
            successful_browsing_journeys: ['rate>0.99'],
            ...Object.fromEntries(phases.flatMap(({ name }) => [
                [`successful_browsing_journeys{phase:${name}}`, ['rate>0.99']],
                [`http_req_duration{phase:${name},traffic:browse}`, ['p(95)<1000']],
            ])),
            ...Object.fromEntries(['student_dashboard', 'event_catalog', 'event_details', 'attendance_qr'].map((name) =>
                [`http_req_duration{name:${name},traffic:browse}`, ['p(95)<1000']],
            )),
        },
    },
    spike: {
        scenario: { executor: 'per-vu-iterations', vus: burstUsers, iterations: 1, exec: 'register', maxDuration: '1m' },
        thresholds: {
            checks: ['rate==1'],
            dropped_iterations: ['count==0'],
            verified_registrations: [`count>=${burstUsers}`],
            'http_req_duration{name:registration_submit}': ['p(95)<2000'],
        },
    },
};

if (!Object.hasOwn(profiles, mode)) {
    throw new Error('MODE must be smoke, fixed, stress, or spike.');
}

if (mode === 'fixed' && (target !== 'http://127.0.0.1:18080' || !/^eventhub-stress-[a-f0-9]{32}$/.test(runId ?? ''))) {
    throw new Error('Fixed load tests require the isolated loopback target and its exact RUN_ID.');
}

export const options = {
    maxRedirects: 0,
    noCookiesReset: true,
    setupTimeout: '5m',
    summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max'],
    scenarios: { [mode]: profiles[mode].scenario },
    thresholds: { http_req_failed: ['rate<0.01'], ...profiles[mode].thresholds },
};

function requestOptions(name, phase, extra = {}) {
    return { timeout: '10s', ...extra, tags: { name, phase, ...extra.tags } };
}

function login(student, phase, jar = http.cookieJar()) {
    const loginPage = http.get(`${target}/login`, requestOptions('login_page', phase, { jar }));
    const token = loginPage.html().find('meta[name="csrf-token"]').attr('content');
    const payload = loginPage.html().find('script[data-page="app"]').text();

    if (!check(loginPage, { 'login page and CSRF token available': (response) => response.status === 200 && Boolean(token && payload) }, { phase })) {
        return null;
    }

    const response = http.post(`${target}/login`, { ...student, _token: token }, requestOptions('student_login', phase, { jar }));
    const authenticated = check(response, {
        'student login redirects to the student dashboard': (result) => result.status === 302
            && ['/student/dashboard', `${target}/student/dashboard`].includes(result.headers.Location),
    }, { phase });

    return authenticated ? JSON.parse(payload).version ?? '' : null;
}

function visit(path, component, name, version, phase, extra = {}) {
    const response = http.get(`${target}${path}`, requestOptions(name, phase, {
        ...extra,
        headers: { 'X-Inertia': 'true', 'X-Inertia-Version': version },
    }));

    if (!check(response, {
        [`${name} returns ${component}`]: (result) => result.status === 200
            && result.headers['X-Inertia'] === 'true' && result.json('component') === component,
    }, { phase })) {
        return null;
    }

    return response.json('props');
}

function isFixture(event) {
    return String(event?.id) === eventId && event?.title === fixtureTitle;
}

export function setup() {
    if (mode === 'fixed') {
        const status = http.get(`${target}/_stress/status`, requestOptions('isolation_handshake', 'preflight'));
        if (status.status !== 200 || status.json('protocol') !== 'eventhub-stress-v1'
            || status.json('event_id') !== Number(eventId) || status.json('run_id') !== runId) {
            exec.test.abort('The target does not match the isolated test deployment.');
        }
    }
    if (mode === 'stress' || mode === 'fixed') {
        if (!browseEvent(browsingStudents[0], 'preflight')) {
            exec.test.abort('The seeded student, event, or attendance session failed the preflight.');
        }
    }

    if (mode === 'spike') {
        return Array.from({ length: burstUsers }, (_, index) => {
            const jar = new http.CookieJar();
            const version = login(registrationStudents[index], 'preflight', jar);
            const props = version === null ? null
                : visit(eventPath, 'student/events/show', 'registration_preflight', version, 'preflight', { jar });

            const event = props?.event?.data;
            if (!isFixture(event) || event.is_registered !== false || event.registration_closed !== false) {
                exec.test.abort(`Registration fixture is unavailable for student ${index + 1}. Seed the test database again.`);
            }

            return { version, cookies: jar.cookiesForURL(`${target}${eventPath}`) };
        });
    }
}

let browseVersion = null;

function browseEvent(student, phase) {
    if (browseVersion === null) {
        http.cookieJar().clear(target);
        browseVersion = login(student, phase);
        if (browseVersion === null) {
            return false;
        }
    }

    const request = { tags: { traffic: 'browse' } };
    const dashboard = visit('/student/dashboard', 'student/dashboard', 'student_dashboard', browseVersion, phase, request);
    const catalog = visit('/student/events', 'student/events', 'event_catalog', browseVersion, phase, request);
    const details = visit(eventPath, 'student/events/show', 'event_details', browseVersion, phase, request);
    if (!check(details?.event?.data, {
        'event is the seeded fixture and student is registered': (event) => isFixture(event) && event.is_registered === true,
    }, { phase })) {
        return false;
    }

    const qr = http.get(`${target}${eventPath}/attendance-qr`, requestOptions('attendance_qr', phase, {
        ...request,
        headers: { Accept: 'application/json' },
    }));
    const qrAvailable = check(qr, {
        'attendance response includes a signed QR token': (result) => result.status === 200
            && result.headers['Content-Type']?.includes('application/json')
            && result.json('ok') === true && Boolean(result.json('token')),
    }, { phase });

    return Boolean(dashboard && catalog && qrAvailable);
}

export function browse() {
    const student = browsingStudents[exec.vu.idInTest - 1];
    if (mode === 'smoke') {
        browseEvent(student, 'smoke');
        return;
    }

    if (mode === 'fixed') {
        successfulJourneys.add(browseEvent(student, `${fixedUsers}_vus`), { phase: `${fixedUsers}_vus` });
        sleep(2);
        return;
    }

    const phaseLength = rampSeconds + holdSeconds;
    const seconds = (Date.now() - exec.scenario.startTime) / 1000;
    const phase = seconds % phaseLength < rampSeconds ? 'ramp'
        : phases[Math.floor(seconds / phaseLength)]?.name ?? 'recovery';

    successfulJourneys.add(browseEvent(student, phase), { phase });
    sleep(2);
}

export function register(sessions) {
    const session = sessions[exec.vu.idInTest - 1];
    const jar = http.cookieJar();
    for (const [name, [value]] of Object.entries(session.cookies)) {
        jar.set(target, name, value, { path: '/' });
    }

    const xsrfToken = session.cookies['XSRF-TOKEN']?.[0];
    const response = http.post(`${target}${eventPath}/register`, {}, requestOptions('registration_submit', 'spike', {
        headers: {
            Referer: `${target}${eventPath}`,
            'X-Inertia': 'true',
            'X-XSRF-TOKEN': decodeURIComponent(xsrfToken ?? ''),
        },
    }));

    if (!check(response, { 'registration redirects back to the event': (result) => [302, 303].includes(result.status)
        && [eventPath, `${target}${eventPath}`].includes(result.headers.Location) })) {
        return;
    }

    const props = visit(eventPath, 'student/events/show', 'registration_verify', session.version, 'spike');
    if (check(props, {
        'new registration persisted and success was confirmed': (result) => result?.event?.data?.is_registered === true
            && result.event.data.registration_status === 'registered' && result.flash?.success?.startsWith('You have registered for '),
    })) {
        verifiedRegistrations.add(1);
    }
}
