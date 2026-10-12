<?php

namespace Database\Seeders;

use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class StressTestSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->command->info('Setting up Stress Test data...');

        $passwordPlain = 'password123';
        $hashedPassword = Hash::make($passwordPlain);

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
            ['title' => 'LOAD TEST EVENT - DO NOT DELETE'],
            [
                'organization_id' => $organization->id,
                'description' => 'Target event for automated stress and load testing.',
                'category' => 'academic',
                'venue' => 'Main Gymnasium',
                'start_datetime' => now()->addWeeks(2),
                'end_datetime' => now()->addWeeks(2)->addHours(4),
                'registration_deadline' => now()->addWeeks(2)->subDay(),
                'max_participants' => 5000,
                'status' => 'published',
                'attendance_required' => true,
                'fee' => null,
                'allowed_departments' => null,
                'allowed_programs' => null,
            ]
        );

        // Ensure an open attendance session exists for Event 41
        AttendanceSession::updateOrCreate(
            [
                'event_id' => $event->id,
                'name' => 'Morning Ingress Attendance',
            ],
            [
                'status' => AttendanceSession::STATUS_OPEN,
                'opened_at' => now(),
                'sort_order' => 1,
            ]
        );

        $this->command->info("Dedicated Event Created! Event ID: {$event->id} with active Attendance Session.");

        // 3. Create 200 test student accounts & handle event registrations
        $studentCount = 200;

        $csvRows = [
            ['email', 'password'],
        ];

        $spikeRows = [
            ['email', 'password'],
        ];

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

            // Pre-register students 1..100 for Event (for QR attendance, certificates, report exports)
            // Keep students 101..200 un-registered to test registration concurrency spike testing
            if ($i <= 100) {
                EventRegistration::updateOrCreate(
                    [
                        'event_id' => $event->id,
                        'student_id' => $student->id,
                    ],
                    [
                        'status' => 'registered',
                        'registered_at' => now(),
                    ]
                );
            } else {
                EventRegistration::where('event_id', $event->id)
                    ->where('student_id', $student->id)
                    ->delete();

                $spikeRows[] = [$email, $passwordPlain];
            }

            $csvRows[] = [$email, $passwordPlain];
        }

        $this->command->info("Created/Updated {$studentCount} test student accounts (1..100 pre-registered, 101..200 fresh).");

        // 4. Export to tests/Fixtures/students.csv and spike_students.csv
        $fixturesDir = base_path('tests/Fixtures');
        if (! is_dir($fixturesDir)) {
            mkdir($fixturesDir, 0755, true);
        }

        $csvFile = fopen($fixturesDir.'/students.csv', 'w');
        foreach ($csvRows as $row) {
            fputcsv($csvFile, $row);
        }
        fclose($csvFile);

        $spikeFile = fopen($fixturesDir.'/spike_students.csv', 'w');
        foreach ($spikeRows as $row) {
            fputcsv($spikeFile, $row);
        }
        fclose($spikeFile);

        $this->command->info('Exported credentials to: tests/Fixtures/students.csv and tests/Fixtures/spike_students.csv');
        $this->command->warn("IMPORTANT: Use Event ID {$event->id} in your VoltTest scenarios.");
    }
}
