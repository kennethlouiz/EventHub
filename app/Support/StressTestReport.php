<?php

namespace App\Support;

use App\Http\Controllers\Organization\AttendanceController;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Produce harness summaries from observed synthetic workflow outcomes.
 *
 * Report success covers the assertions and traffic exercised in that isolated
 * run; it is not deployment certification or proof of unrestricted concurrency.
 */
class StressTestReport
{
    public function matchesDatabase(Request $request, Event $event): bool
    {
        if (DB::connection()->getDriverName() === 'mysql') {
            DB::statement('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        }

        return DB::transaction(function () use ($request, $event): bool {
            $expected = $event->attendances()->with(['student', 'session.event'])->get()->map(function ($attendance) use ($event): array {
                return [
                    $event->title, $attendance->session->displayName(), $attendance->student->name,
                    $attendance->student->student_number, $attendance->student->department,
                    CourseCatalog::resolveCode($attendance->student->course) ?? $attendance->student->course,
                    $attendance->student->year_level, $attendance->student->section,
                    $attendance->statusLabel(), $attendance->checked_in_at->toDateTimeString(), '',
                ];
            })->all();

            $response = app(AttendanceController::class)->export($request, $event);
            ob_start();
            try {
                $response->sendContent();
                $csv = (string) ob_get_contents();
            } finally {
                ob_end_clean();
            }

            $stream = fopen('php://temp', 'w+');
            fwrite($stream, ltrim($csv, "\xEF\xBB\xBF"));
            rewind($stream);
            $header = fgetcsv($stream, escape: '');
            $actual = [];
            while (($row = fgetcsv($stream, escape: '')) !== false) {
                $actual[] = $row;
            }
            fclose($stream);
            sort($expected);
            sort($actual);

            return $header === ['Event', 'Session', 'Student Name', 'Student Number', 'Department', 'Course', 'Year Level', 'Section', 'Status', 'Checked-in At', 'Signature']
                && $expected !== [] && $actual === $expected;
        });
    }
}
