<?php

namespace App\VoltTests;

use App\Support\StressTestConfiguration;
use App\Support\StressTestScenario;
use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

/**
 * Exercise synthetic administrator management/moderation against the isolated target.
 *
 * Scenario weights describe traffic mix, not coverage or concurrency guarantees.
 * Uses StressTestConfiguration/Scenario and dedicated fixtures; never target real
 * accounts. See docs/testing.md for isolation and harness prerequisites.
 */
class AdminManagementStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $eventId = StressTestConfiguration::eventId();
        $scenario = $manager->scenario('Admin management and event moderation')->weight(3);
        StressTestScenario::login($scenario, 'admin', 'testadmin@eventhub.test', 'password123');
        $scenario->step('Browse organizations')->get(route('admin.organizations', absolute: false))->expectStatus(200);
        $scenario->step('Browse users')->get(route('admin.users', absolute: false))->expectStatus(200);
        $scenario->step('Inspect event')->get(route('admin.events.show', ['event' => $eventId], false))->expectStatus(200);
        $scenario->step('Moderate the dummy event')->patch(route('admin.events.update', ['event' => $eventId], false), [
            '_token' => '${csrf_token}', 'is_featured' => true,
        ], ['Content-Type' => 'application/json'])->expectStatus(302);
        StressTestScenario::verify($scenario, $eventId, 'admin');
        StressTestScenario::logout($scenario);
    }
}
