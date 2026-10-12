<?php

namespace App\VoltTests;

use VoltTest\Laravel\Contracts\VoltTestCase;
use VoltTest\Laravel\VoltTestManager;

class ParticipantPaymentStressTest implements VoltTestCase
{
    public function define(VoltTestManager $manager): void
    {
        $target = config('volttest.base_url') ?: 'https://cspceventhub.tech';
        $manager->target($target);

        $scenario = $manager->scenario('Participant Roster & Payment Processing Stress Test');

        // Step 1: Authenticate as Organization
        $scenario->step('1. Organization Login')
            ->post('/login', [
                'email' => 'testorg@eventhub.test',
                'password' => 'password123',
                'role' => 'organization',
            ], ['Content-Type' => 'application/x-www-form-urlencoded'])
            ->expectStatus(302)
            ->thinkTime('1s');

        // Step 2: Access Event 41 Participants & Payment Management
        $scenario->step('2. Access Event 41 Participants')
            ->get('/organization/events/41/participants')
            ->expectStatus(200)
            ->thinkTime('1s');

        // Step 3: Filter Participants by Registration & Payment Status
        $scenario->step('3. Filter Participant Payment Records')
            ->get('/organization/participants?event=41')
            ->expectStatus(200);
    }
}
