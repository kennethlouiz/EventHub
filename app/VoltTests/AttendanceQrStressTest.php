<?php

namespace App\VoltTests;

use App\Support\StressTestConfiguration;
use App\Support\StressTestScenario;
use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

class AttendanceQrStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $eventId = StressTestConfiguration::eventId();
        $scenario = $manager->scenario('Student attendance QR display and token validity')->weight(20);
        $scenario->dataSource('registered_students.csv', 'unique', true);
        StressTestScenario::login($scenario, 'student');
        $scenario->step('Display attendance QR')->get(route('student.events.attendance-qr', ['event' => $eventId], false), [
            'Accept' => 'application/json',
        ])->expectStatus(200)->extractJson('qr_token', 'token');
        StressTestScenario::verify($scenario, $eventId, 'qr', ['token' => '${qr_token}']);
        StressTestScenario::logout($scenario);
    }
}
