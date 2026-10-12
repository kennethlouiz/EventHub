<?php

namespace App\VoltTests;

use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

class AttendanceQrStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $target = config('volttest.base_url') ?: 'https://cspceventhub.tech';
        $manager->target($target);

        $scenario = $manager->scenario('Attendance QR Retrieval Stress Test');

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

        // Step 2: Open Event 41 Details
        $scenario->step('2. View Event Details')
            ->get('/student/events/41')
            ->expectStatus(200)
            ->thinkTime('1s');

        // Step 3: Fetch Dynamic Signed Attendance QR Code
        $scenario->step('3. Fetch Attendance QR Code')
            ->get('/student/events/41/attendance-qr', [
                'Accept' => 'application/json',
            ])
            ->expectStatus(200);
    }
}
