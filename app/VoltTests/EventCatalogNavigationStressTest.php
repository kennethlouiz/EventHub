<?php

namespace App\VoltTests;

use App\Support\StressTestConfiguration;
use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

/**
 * Measure authenticated event/module navigation against synthetic fixture data.
 *
 * Scenario weights describe traffic mix, not coverage or concurrency guarantees.
 * Uses StressTestConfiguration/Scenario and dedicated fixtures; never target real
 * accounts. See docs/testing.md for isolation and harness prerequisites.
 */
class EventCatalogNavigationStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $eventId = StressTestConfiguration::eventId();

        $scenario = $manager->scenario('Event Catalog & Module Navigation Stress Test')->weight(7);

        // Load 100 student credentials from tests/Fixtures/students.csv
        $scenario->dataSource('students.csv', 'unique', true);

        $scenario->step('Load Login Form')
            ->get('/login')
            ->expectStatus(200)
            ->extractCsrfToken('csrf_token', 'meta[name=csrf-token]', 'content');

        // Step 1: Authenticate as student
        $scenario->step('1. Student Login')
            ->post('/login', [
                '_token' => '${csrf_token}',
                'email' => '${email}',
                'password' => '${password}',
                'role' => 'student',
            ], ['Content-Type' => 'application/x-www-form-urlencoded'])
            ->expectStatus(302)
            ->thinkTime('1s');

        // Step 2: Navigate to Student Dashboard
        $scenario->step('2. Load Student Dashboard')
            ->get('/student/dashboard')
            ->expectStatus(200)
            ->thinkTime('1s');

        // Step 3: Browse Event Catalog
        $scenario->step('3. Browse Event Catalog')
            ->get('/student/events')
            ->expectStatus(200)
            ->thinkTime('1s');

        // Step 4: View Target Target Event Details
        $scenario->step('4. View Target Event Details')
            ->get(route('student.events.show', ['event' => $eventId], false))
            ->expectStatus(200)
            ->thinkTime('1s');

        // Step 5: View My Registered Events
        $scenario->step('5. View My Events')
            ->get('/student/my-events')
            ->expectStatus(200)
            ->extractCsrfToken('csrf_token', 'meta[name=csrf-token]', 'content');

        $scenario->step('Student Logout')
            ->post('/logout', ['_token' => '${csrf_token}'], ['Content-Type' => 'application/x-www-form-urlencoded'])
            ->expectStatus(302);
    }
}
