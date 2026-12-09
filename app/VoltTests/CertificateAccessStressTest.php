<?php

namespace App\VoltTests;

use App\Support\StressTestConfiguration;
use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

/**
 * Exercise certificate/document access for seeded eligible synthetic participants.
 *
 * Scenario weights describe traffic mix, not coverage or concurrency guarantees.
 * Uses StressTestConfiguration/Scenario and dedicated fixtures; never target real
 * accounts. See docs/testing.md for isolation and harness prerequisites.
 */
class CertificateAccessStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $eventId = StressTestConfiguration::eventId();

        $scenario = $manager->scenario('Certificate & Document Access Stress Test')->weight(5);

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

        // Step 2: Access Certificates for Target Event
        $scenario->step('2. Access Target Event Certificates')
            ->get(route('student.certificates', ['event' => $eventId], false))
            ->expectStatus(200)
            ->thinkTime('1s');

        // Step 3: Access Registration Receipts
        $scenario->step('3. Access Registration Receipts')
            ->get('/student/receipts')
            ->expectStatus(200)
            ->thinkTime('1s');

        // Step 4: Access Post-Event Evaluation Center
        $scenario->step('4. Access Evaluation Center')
            ->get('/student/evaluations')
            ->expectStatus(200)
            ->extractCsrfToken('csrf_token', 'meta[name=csrf-token]', 'content');

        $scenario->step('Student Logout')
            ->post('/logout', ['_token' => '${csrf_token}'], ['Content-Type' => 'application/x-www-form-urlencoded'])
            ->expectStatus(302);
    }
}
