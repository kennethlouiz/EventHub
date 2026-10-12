<?php

namespace App\VoltTests;

use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

class AttendanceReportExportStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $target = config('volttest.base_url') ?: 'https://cspceventhub.tech';
        $manager->target($target);

        $scenario = $manager->scenario('Attendance Report & Export Stress Test');

        // Step 1: Authenticate as Organization
        $scenario->step('1. Organization Login')
            ->post('/login', [
                'email' => 'testorg@eventhub.test',
                'password' => 'password123',
                'role' => 'organization',
            ], ['Content-Type' => 'application/x-www-form-urlencoded'])
            ->expectStatus(302)
            ->thinkTime('1s');

        // Step 2: Open Organization Dashboard
        $scenario->step('2. Load Organization Dashboard')
            ->get('/organization/dashboard')
            ->expectStatus(200)
            ->thinkTime('1s');

        // Step 3: Open Event 41 Attendance Workspace
        $scenario->step('3. Access Event 41 Attendance Workspace')
            ->get('/organization/events/41/attendance')
            ->expectStatus(200)
            ->thinkTime('1s');

        // Step 4: Generate and Export Attendance CSV Report
        $scenario->step('4. Export Event 41 Attendance Report')
            ->get('/organization/events/41/attendance/export')
            ->expectStatus(200);
    }
}
