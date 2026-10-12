<?php

namespace App\VoltTests;

use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

class EventCatalogNavigationStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $target = config('volttest.base_url') ?: 'https://cspceventhub.tech';
        $manager->target($target);

        $scenario = $manager->scenario('Event Catalog & Module Navigation Stress Test');

        // Load 100 student credentials from tests/Fixtures/students.csv
        $scenario->dataSource('students.csv', 'unique', true);

        // Step 1: Authenticate as student
        $scenario->step('1. Student Login')
            ->post('/login', [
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

        // Step 4: View Target Event 41 Details
        $scenario->step('4. View Event 41 Details')
            ->get('/student/events/41')
            ->expectStatus(200)
            ->thinkTime('1s');

        // Step 5: View My Registered Events
        $scenario->step('5. View My Events')
            ->get('/student/my-events')
            ->expectStatus(200);
    }
}
