<?php

namespace App\VoltTests;

use App\Support\StressTestConfiguration;
use App\Support\StressTestScenario;
use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

/**
 * Exercise attendance listing/export and verify the synthetic snapshot.
 *
 * Scenario weights describe traffic mix, not coverage or concurrency guarantees.
 * Uses StressTestConfiguration/Scenario and dedicated fixtures; never target real
 * accounts. See docs/testing.md for isolation and harness prerequisites.
 */
class AttendanceReportExportStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $eventId = StressTestConfiguration::eventId();
        $scenario = $manager->scenario('Organization attendance reports, CSV export and snapshot accuracy')->weight(10);
        StressTestScenario::login($scenario, 'organization', 'testorg@eventhub.test', 'password123');
        $scenario->step('Open attendance report')->get(route('organization.events.attendance', ['event' => $eventId], false))->expectStatus(200);
        $scenario->step('Download attendance CSV')->get(route('organization.events.attendance.export', ['event' => $eventId], false))->expectStatus(200);
        StressTestScenario::verify($scenario, $eventId, 'report');
        StressTestScenario::logout($scenario);
    }
}
