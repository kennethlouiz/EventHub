<?php

namespace App\VoltTests;

use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

class EventRegistrationSpikeTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $target = config('volttest.base_url') ?: 'http://localhost:8000';
        $manager->target($target);

        $scenario = $manager->scenario('Event Registration Spike Test');

        // Load 100 student credentials from tests/Fixtures/students.csv
        $scenario->dataSource('students.csv', 'unique', true);

        // Step 1: Fetch login page & extract CSRF token
        $scenario->step('1. Get Login Page')
            ->get('/login')
            ->expectStatus(200)
            ->extractHtml('csrf_token', 'meta[name=csrf-token]', 'content');

        // Step 2: Authenticate as student
        $scenario->step('2. Student Login')
            ->post('/login', [
                '_token' => '${csrf_token}',
                'email' => '${email}',
                'password' => '${password}',
                'role' => 'student',
            ], ['Content-Type' => 'application/x-www-form-urlencoded'])
            ->expectStatus(302);

        // Step 3: Browse Event 41
        $scenario->step('3. View Event Details')
            ->get('/student/events/41')
            ->expectStatus(200);

        // Step 4: Register for Event 41
        $scenario->step('4. Submit Event Registration')
            ->post('/student/events/41/register', [
                '_token' => '${csrf_token}',
            ], ['Content-Type' => 'application/x-www-form-urlencoded'])
            ->expectStatus(302);
    }
}
