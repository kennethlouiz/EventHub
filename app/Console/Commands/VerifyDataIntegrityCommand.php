<?php

namespace App\Console\Commands;

use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use App\Support\StressTestIsolation;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Check synthetic workflow invariants for an explicitly isolated stress run.
 *
 * Database identity and event markers are preconditions. Results validate the
 * implemented assertions, not a general proof of ACID behavior or production readiness.
 */
class VerifyDataIntegrityCommand extends Command
{
    /**
     * The name and signature of the console command.
     */
    protected $signature = 'volttest:verify-integrity {event : The isolated test event ID} {--require-workflows : Require successful verification of every write workflow}';

    /**
     * The console command description.
     */
    protected $description = 'Verify database ACID consistency and data integrity after stress testing';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        if (! StressTestIsolation::enabled()) {
            $this->error('Integrity checks require the isolated stress database and a valid STRESS_RUN_ID.');

            return self::FAILURE;
        }

        $eventId = (int) $this->argument('event');
        $event = Event::find($eventId);

        if (! $event) {
            $this->error("Event with ID {$eventId} not found.");

            return self::FAILURE;
        }

        StressTestIsolation::ensureEvent($event);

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

        $duplicateAttendances = Attendance::query()->where('event_id', $event->id)
            ->select('attendance_session_id', 'student_id')->groupBy('attendance_session_id', 'student_id')
            ->havingRaw('COUNT(*) > 1')->get()->count();
        $unregisteredAttendances = Attendance::query()->where('event_id', $event->id)
            ->whereNotExists(function ($query): void {
                $query->selectRaw('1')->from('event_registrations')
                    ->whereColumn('event_registrations.event_id', 'attendances.event_id')
                    ->whereColumn('event_registrations.student_id', 'attendances.student_id');
            })->count();
        $attendancePassed = $orphanAttendances === 0 && $duplicateAttendances === 0 && $unregisteredAttendances === 0;
        $checks[] = [
            'Test Check' => 'Attendance Relational Integrity',
            'Details' => "{$attendances} logs, {$orphanAttendances} orphans, {$duplicateAttendances} duplicates, {$unregisteredAttendances} unregistered",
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

        $paymentErrors = $event->registrations()->where('payment_status', 'paid')->with('student')->get()
            ->filter(fn (EventRegistration $registration): bool => $registration->fee_paid_at === null
                || (float) data_get($registration->receipt_snapshot, 'fee') !== (float) $event->fee
                || data_get($registration->receipt_snapshot, 'payer.student_number') !== $registration->student?->student_number)->count();
        $paymentPassed = $paymentErrors === 0;
        $checks[] = ['Test Check' => 'Payment Persistence', 'Details' => "{$paymentErrors} inconsistent paid registrations",
            'Integrity' => $paymentPassed ? '1.00' : '0.00', 'Status' => $paymentPassed ? 'Passed' : 'Failed'];

        $workflowsPassed = true;
        if ($this->option('require-workflows')) {
            foreach (['registration', 'capacity', 'qr', 'attendance', 'payment', 'report', 'admin'] as $workflow) {
                $verified = (int) Cache::get('stress:'.config('volttest.isolated.run_id').':'.$workflow, 0);
                $workflowsPassed = $workflowsPassed && $verified > 0;
                $checks[] = ['Test Check' => 'Verified '.$workflow, 'Details' => "{$verified} successful result checks",
                    'Integrity' => $verified > 0 ? '1.00' : '0.00', 'Status' => $verified > 0 ? 'Passed' : 'Failed (Not exercised)'];
            }
        }

        $this->table(
            ['Audit Check', 'Evaluation Details', 'Score', 'Status'],
            $checks
        );

        $allPassed = $capacityPassed && $duplicatesPassed && $attendancePassed && $accountPassed && $paymentPassed && $workflowsPassed;
        $overallScore = $allPassed ? '1.00' : '0.00';
        $functionality = $allPassed ? 'Completely Functional' : 'Needs Review';

        $this->info("\n---------------------------------------------------------------------");
        $this->info("DATA REMAINS CORRECT AUDIT RESULT: {$overallScore} ({$functionality})");
        $this->info("---------------------------------------------------------------------\n");

        return $allPassed ? self::SUCCESS : self::FAILURE;
    }
}
