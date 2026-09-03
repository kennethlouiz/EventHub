<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->foreignId('attendance_session_id')
                ->nullable()
                ->after('event_id')
                ->constrained('attendance_sessions')
                ->cascadeOnDelete();
        });

        $this->backfillAttendanceSessions();

        Schema::table('attendances', function (Blueprint $table) {
            $table->dropUnique(['event_id', 'student_id']);
            $table->unique(['attendance_session_id', 'student_id']);
        });
    }

    public function down(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->dropUnique(['attendance_session_id', 'student_id']);
            $table->dropConstrainedForeignId('attendance_session_id');
            $table->unique(['event_id', 'student_id']);
        });
    }

    private function backfillAttendanceSessions(): void
    {
        $eventIds = DB::table('attendances')
            ->whereNull('attendance_session_id')
            ->distinct()
            ->pluck('event_id');

        foreach ($eventIds as $eventId) {
            $sessionId = DB::table('attendance_sessions')->insertGetId([
                'event_id' => $eventId,
                'name' => 'General',
                'status' => 'closed',
                'opened_at' => null,
                'closed_at' => now(),
                'sort_order' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('attendances')
                ->where('event_id', $eventId)
                ->whereNull('attendance_session_id')
                ->update(['attendance_session_id' => $sessionId]);
        }
    }
};
