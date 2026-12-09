<?php

namespace Database\Seeders;

use App\Models\Admin;
use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Support\StressTestIsolation;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Create synthetic workflow fixtures only after the isolation guard succeeds.
 *
 * Uses deterministic test identities and updates existing fixture rows; this is
 * not a production account seed or a safe procedure for operational databases.
 */
class StressTestSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        StressTestIsolation::ensureEnabled();
        $this->command->info('Setting up Stress Test data...');

        $now = now()->toImmutable();
        $hashedPassword = Hash::make('password123');

        // 1. Ensure dedicated approved test organization exists
        $organization = Organization::updateOrCreate(
            ['email' => 'testorg@eventhub.test'],
            [
                'name' => 'Load Test Organization',
                'password' => $hashedPassword,
                'email_verified_at' => now(),
                'profile_completed_at' => now(),
                'department' => 'CCS',
                'acronym' => 'LTO',
                'status' => 'approved',
            ]
        );

        // 2. Create or update the Stress Test Event
        $event = Event::updateOrCreate(
            ['organization_id' => $organization->id, 'title' => StressTestIsolation::EVENT_TITLE],
            [
                'description' => 'Target event for automated stress and load testing.',
                'category' => 'academic',
                'venue' => 'Main Gymnasium',
                'start_datetime' => $now->startOfDay(),
                'end_datetime' => $now->addDay(),
                'registration_deadline' => $now->addDay(),
                'accepts_registrations' => true,
                'max_participants' => 5000,
                'status' => 'ongoing',
                'attendance_required' => true,
                'fee' => 150,
                'allowed_departments' => null,
                'allowed_programs' => null,
            ]
        );

        $session = AttendanceSession::updateOrCreate(
            [
                'event_id' => $event->id,
                'name' => 'Morning Ingress Attendance',
            ],
            [
                'status' => AttendanceSession::STATUS_OPEN,
                'session_date' => $now->toDateString(),
                'opened_at' => $now,
                'sort_order' => 1,
            ]
        );

        $this->command->info("Dedicated Event Created! Event ID: {$event->id} with active Attendance Session.");

        Admin::updateOrCreate(['email' => 'testadmin@eventhub.test'], [
            'name' => 'Stress Test Admin', 'password' => $hashedPassword,
        ]);

        $capacityEvent = Event::updateOrCreate([
            'organization_id' => $organization->id, 'title' => 'LOAD TEST CAPACITY EVENT',
        ], [
            'description' => 'Full event used to verify capacity rejection.', 'category' => 'academic', 'venue' => 'Test venue',
            'start_datetime' => $now->startOfDay(), 'end_datetime' => $now->addDay(), 'registration_deadline' => $now->addDay(),
            'accepts_registrations' => true, 'max_participants' => 1, 'status' => 'ongoing', 'attendance_required' => false,
        ]);

        $studentCount = 4 * StressTestIsolation::GROUP_SIZE + 1;

        for ($i = 1; $i <= $studentCount; $i++) {
            $email = "teststudent_{$i}@eventhub.test";

            $student = Student::updateOrCreate(
                ['email' => $email],
                [
                    'name' => "Stress Student {$i}",
                    'password' => $hashedPassword,
                    'email_verified_at' => now(),
                    'profile_completed_at' => now(),
                    'department' => 'CCS',
                    'student_number' => sprintf('STRESS-%04d', $i),
                    'year_level' => '3rd',
                    'section' => 'A',
                    'course' => 'BSCS',
                ]
            );

            // Match the registered and fresh student groups in the checked-in CSV fixtures.
            if ($i <= 200 || $i > 400) {
                EventRegistration::updateOrCreate(
                    [
                        'event_id' => $event->id,
                        'student_id' => $student->id,
                    ],
                    [
                        'status' => 'registered',
                        'registered_at' => now(),
                        'payment_status' => 'unpaid',
                    ]
                );
            } else {
                EventRegistration::where('event_id', $event->id)
                    ->where('student_id', $student->id)
                    ->delete();
            }
        }

        $sentinel = Student::query()->where('email', 'teststudent_801@eventhub.test')->firstOrFail();
        EventRegistration::updateOrCreate(['event_id' => $capacityEvent->id, 'student_id' => $sentinel->id], [
            'status' => 'registered', 'registered_at' => $now,
        ]);
        Attendance::updateOrCreate(['event_id' => $event->id, 'attendance_session_id' => $session->id, 'student_id' => $sentinel->id], [
            'checked_in_at' => $now, 'status' => 'checked_in', 'method' => 'qr_code',
            'checked_in_by_type' => $organization->getMorphClass(), 'checked_in_by_id' => $organization->id,
        ]);

        $this->command->info("Created/Updated {$studentCount} test students with separate 200-account groups for QR display, registration, scanning and payments.");

        $this->command->info("EVENT_ID={$event->id}");
    }
}
