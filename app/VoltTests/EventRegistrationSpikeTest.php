<?php

namespace App\VoltTests;

use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

class EventRegistrationSpikeTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $target = config('volttest.base_url') ?: 'https://cspceventhub.tech';
        $manager->target($target);

        $scenario = $manager->scenario('Event Registration Spike Test');

        // Load 100 student credentials from tests/Fixtures/students.csv
        $scenario->dataSource('students.csv', 'unique', true);

        // Step 1: Authenticate as student
        $scenario->step('1. Student Login')
            ->post('/login', [
                'email' => '${email}',
                'password' => '${password}',
                'role' => 'student',
            ], ['Content-Type' => 'application/x-www-form-urlencoded'])
            ->expectStatus(302);

        // Step 2: Browse Event 41
        $scenario->step('2. View Event Details')
            ->get('/student/events/41')
            ->expectStatus(200);

        // Step 3: Register for Event 41
        $scenario->step('3. Submit Event Registration')
            ->post('/student/events/41/register', [], ['Content-Type' => 'application/x-www-form-urlencoded'])
            ->expectStatus(302);
    }
}
