<?php

namespace App\VoltTests;

use App\Support\StressTestConfiguration;
use App\Support\StressTestScenario;
use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

/**
 * Exercise organization payment updates and verify receipt persistence.
 *
 * Scenario weights describe traffic mix, not coverage or concurrency guarantees.
 * Uses StressTestConfiguration/Scenario and dedicated fixtures; never target real
 * accounts. See docs/testing.md for isolation and harness prerequisites.
 */
class ParticipantPaymentStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $eventId = StressTestConfiguration::eventId();
        $scenario = $manager->scenario('Organization payment update and receipt persistence')->weight(10);
        $scenario->dataSource('payment_students.csv', 'unique', true);
        StressTestScenario::login($scenario, 'organization', 'testorg@eventhub.test', 'password123');
        $scenario->step('View event participants')->get(route('organization.events.participants', ['event' => $eventId], false))->expectStatus(200);
        $scenario->step('Prepare an unpaid dummy registration')->post(route('stress.prepare', ['event' => $eventId, 'workflow' => 'payment'], false), [
            '_token' => '${csrf_token}', 'email' => '${email}',
        ], ['Content-Type' => 'application/json'])->expectStatus(200)->extractJson('registration_id', 'registration_id');
        $scenario->step('Confirm payment using the real payment route')->patch('/organization/events/'.$eventId.'/registrations/${registration_id}/payment', [
            '_token' => '${csrf_token}', 'payment_status' => 'paid',
        ], ['Content-Type' => 'application/json'])->expectStatus(302);
        StressTestScenario::verify($scenario, $eventId, 'payment', ['email' => '${email}']);
        StressTestScenario::logout($scenario);
    }
}
