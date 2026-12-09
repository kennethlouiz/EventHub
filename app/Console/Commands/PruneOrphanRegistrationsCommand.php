<?php

namespace App\Console\Commands;

use App\Models\Attendance;
use App\Models\EventRegistration;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

#[Signature('eventhub:prune-orphan-registrations {--force : Delete without confirmation}')]
#[Description('Delete event registrations and attendances that point at missing events')]
class PruneOrphanRegistrationsCommand extends Command
{
    /**
     * Count and optionally delete orphaned registrations/attendance in a transaction.
     *
     * This is destructive maintenance, not a read-only audit. Confirmation defaults
     * to yes; --force bypasses it. Operators must establish backup and target first.
     *
     * Execute the console command.
     */
    public function handle(): int
    {
        $orphanRegistrations = EventRegistration::query()
            ->whereDoesntHave('event')
            ->count();

        $orphanAttendances = Attendance::query()
            ->whereDoesntHave('event')
            ->count();

        if ($orphanRegistrations === 0 && $orphanAttendances === 0) {
            $this->info('No orphaned registrations or attendances found.');

            return self::SUCCESS;
        }

        $this->warn("Found {$orphanRegistrations} orphaned registration(s) and {$orphanAttendances} orphaned attendance(s).");

        if (! $this->option('force') && ! $this->confirm('Delete these orphaned rows?', true)) {
            $this->info('Cancelled.');

            return self::SUCCESS;
        }

        $deletedRegistrations = 0;
        $deletedAttendances = 0;

        DB::transaction(function () use (&$deletedRegistrations, &$deletedAttendances): void {
            $deletedRegistrations = EventRegistration::query()
                ->whereDoesntHave('event')
                ->delete();

            $deletedAttendances = Attendance::query()
                ->whereDoesntHave('event')
                ->delete();
        });

        $this->info("Deleted {$deletedRegistrations} registration(s) and {$deletedAttendances} attendance(s).");

        return self::SUCCESS;
    }
}
