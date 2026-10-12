<?php

namespace App\VoltTests;

use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

class CertificateAccessStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $target = config('volttest.base_url') ?: 'https://cspceventhub.tech';
        $manager->target($target);

        $scenario = $manager->scenario('Certificate & Document Access Stress Test');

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

        // Step 2: Access Certificates for Event 41
        $scenario->step('2. Access Event 41 Certificates')
            ->get('/student/certificates?event=41')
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
            ->expectStatus(200);
    }
}
