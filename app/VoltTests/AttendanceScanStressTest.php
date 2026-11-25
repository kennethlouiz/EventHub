<?php

namespace App\VoltTests;

use App\Support\StressTestConfiguration;
use App\Support\StressTestScenario;
use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

class AttendanceScanStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $eventId = StressTestConfiguration::eventId();
        $scenario = $manager->scenario('Organization QR scan, attendance write and duplicate scan')->weight(20);
        $scenario->dataSource('attendance_students.csv', 'unique', true);
        StressTestScenario::login($scenario, 'organization', 'testorg@eventhub.test', 'password123');
        $scenario->step('Prepare a fresh dummy QR for scanning')->post(route('stress.prepare', ['event' => $eventId, 'workflow' => 'attendance'], false), [
            '_token' => '${csrf_token}', 'email' => '${email}',
        ], ['Content-Type' => 'application/json'])->expectStatus(200)->extractJson('qr_token', 'token');
        $scenario->step('Scan QR and create attendance')->post(route('organization.attendance.scan', absolute: false), [
            '_token' => '${csrf_token}', 'event_id' => $eventId, 'token' => '${qr_token}',
        ], ['Content-Type' => 'application/json', 'Accept' => 'application/json'])->expectStatus(201);
        $scenario->step('Repeat QR scan without another attendance row')->post(route('organization.attendance.scan', absolute: false), [
            '_token' => '${csrf_token}', 'event_id' => $eventId, 'token' => '${qr_token}',
        ], ['Content-Type' => 'application/json', 'Accept' => 'application/json'])->expectStatus(200);
        StressTestScenario::verify($scenario, $eventId, 'attendance', ['email' => '${email}']);
        StressTestScenario::logout($scenario);
    }
}
