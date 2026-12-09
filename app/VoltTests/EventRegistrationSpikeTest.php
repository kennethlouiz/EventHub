<?php

namespace App\VoltTests;

use App\Support\StressTestConfiguration;
use App\Support\StressTestScenario;
use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

/**
 * Exercise registration writes, duplicates and capacity assertions with synthetic students.
 *
 * Scenario weights describe traffic mix, not coverage or concurrency guarantees.
 * Uses StressTestConfiguration/Scenario and dedicated fixtures; never target real
 * accounts. See docs/testing.md for isolation and harness prerequisites.
 */
class EventRegistrationSpikeTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $eventId = StressTestConfiguration::eventId();
        $scenario = $manager->scenario('Student registration, duplicate prevention and capacity')->weight(25);
        $scenario->dataSource('spike_students.csv', 'unique', true);
        StressTestScenario::login($scenario, 'student');
        $scenario->step('Prepare fresh dummy registration')->post(route('stress.prepare', ['event' => $eventId, 'workflow' => 'registration'], false), [
            '_token' => '${csrf_token}',
        ], ['Content-Type' => 'application/json'])->expectStatus(200)->extractJson('capacity_event_id', 'capacity_event_id');
        $scenario->step('Attempt registration for a full event')->post('/student/events/${capacity_event_id}/register', [
            '_token' => '${csrf_token}',
        ], ['Content-Type' => 'application/x-www-form-urlencoded'])->expectStatus(302);
        StressTestScenario::verify($scenario, $eventId, 'capacity');
        $scenario->step('Register for the event')->post(route('student.events.register', ['event' => $eventId], false), [
            '_token' => '${csrf_token}',
        ], ['Content-Type' => 'application/x-www-form-urlencoded'])->expectStatus(302);
        StressTestScenario::verify($scenario, $eventId, 'registration');
        $scenario->step('Repeat the same registration')->post(route('student.events.register', ['event' => $eventId], false), [
            '_token' => '${csrf_token}',
        ], ['Content-Type' => 'application/x-www-form-urlencoded'])->expectStatus(302);
        StressTestScenario::verify($scenario, $eventId, 'registration');
        StressTestScenario::logout($scenario);
    }
}
