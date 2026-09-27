<?php

namespace App\Console\Commands;

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class VerifyDataIntegrityCommand extends Command
{
    /**
     * The name and signature of the console command.
     */
    protected $signature = 'volttest:verify-integrity {event=41 : The target event ID}';

    /**
     * The console command description.
     */
    protected $description = 'Verify database ACID consistency and data integrity after stress testing';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $eventId = (int) $this->argument('event');
        $event = Event::find($eventId);

        if (! $event) {
            $this->error("Event with ID {$eventId} not found.");

            return self::FAILURE;
        }

        $this->info('=====================================================================');
        $this->info('EVENTHUB DATA INTEGRITY & CONSISTENCY AUDIT REPORT');
        $this->info("Target Event ID: {$event->id} ({$event->title})");
        $this->info("Max Capacity:    {$event->max_participants}");
        $this->info("=====================================================================\n");

        $checks = [];

        // Check 1: Capacity Bounds Check (No overbooking)
        $registrationCount = EventRegistration::where('event_id', $event->id)
            ->whereIn('status', ['registered', 'waitlisted'])
            ->count();

        $capacityPassed = $event->max_participants === null || $registrationCount <= $event->max_participants;
        $checks[] = [
            'Test Check' => 'Capacity Overflow Protection',
            'Details' => "{$registrationCount} / {$event->max_participants} slots used",
            'Integrity' => $capacityPassed ? '1.00' : '0.00',
            'Status' => $capacityPassed ? 'Passed (No Overbooking)' : 'Failed (Overbooked)',
        ];

        // Check 2: Zero Duplicate Registrations (ACID Uniqueness)
        $duplicates = DB::table('event_registrations')
            ->select('student_id', DB::raw('COUNT(*) as total'))
            ->where('event_id', $event->id)
            ->groupBy('student_id')
            ->having('total', '>', 1)
            ->get();

        $duplicatesPassed = $duplicates->isEmpty();
        $checks[] = [
            'Test Check' => 'Duplicate Registration Prevention',
            'Details' => $duplicatesPassed ? '0 duplicate student records' : "{$duplicates->count()} duplicate(s) found",
            'Integrity' => $duplicatesPassed ? '1.00' : '0.00',
            'Status' => $duplicatesPassed ? 'Passed (Zero Duplicates)' : 'Failed',
        ];

        // Check 3: Attendance Relational Integrity
        $sessions = AttendanceSession::where('event_id', $event->id)->count();
        $attendances = Attendance::where('event_id', $event->id)->count();
        $orphanAttendances = Attendance::where('event_id', $event->id)
            ->whereNotIn('attendance_session_id', AttendanceSession::where('event_id', $event->id)->pluck('id'))
            ->count();

        $attendancePassed = $orphanAttendances === 0;
        $checks[] = [
            'Test Check' => 'Attendance Relational Integrity',
            'Details' => "{$attendances} logs across {$sessions} session(s), {$orphanAttendances} orphans",
            'Integrity' => $attendancePassed ? '1.00' : '0.00',
            'Status' => $attendancePassed ? 'Passed (Fully Consistent)' : 'Failed',
        ];

        // Check 4: Test Student Account Validity
        $testStudentCount = Student::where('email', 'like', '%@eventhub.test')->count();
        $verifiedCount = Student::where('email', 'like', '%@eventhub.test')
            ->whereNotNull('profile_completed_at')
            ->count();

        $accountPassed = $testStudentCount > 0 && $testStudentCount === $verifiedCount;
        $checks[] = [
            'Test Check' => 'Student Profile & Authentication Integrity',
            'Details' => "{$verifiedCount} / {$testStudentCount} verified test student profiles",
            'Integrity' => $accountPassed ? '1.00' : '0.00',
            'Status' => $accountPassed ? 'Passed (All Profiles Valid)' : 'Failed',
        ];

        $this->table(
            ['Audit Check', 'Evaluation Details', 'Score', 'Status'],
            $checks
        );

        $allPassed = $capacityPassed && $duplicatesPassed && $attendancePassed && $accountPassed;
        $overallScore = $allPassed ? '1.00' : '0.00';
        $functionality = $allPassed ? 'Completely Functional' : 'Needs Review';

        $this->info("\n---------------------------------------------------------------------");
        $this->info("DATA REMAINS CORRECT AUDIT RESULT: {$overallScore} ({$functionality})");
        $this->info("---------------------------------------------------------------------\n");

        return $allPassed ? self::SUCCESS : self::FAILURE;
    }
}
