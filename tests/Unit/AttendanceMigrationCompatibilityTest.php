<?php

namespace Tests\Unit;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AttendanceMigrationCompatibilityTest extends TestCase
{
    public function test_event_foreign_index_survives_replacing_attendance_uniqueness(): void
    {
        Schema::create('attendances', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('event_id');
            $table->unsignedBigInteger('student_id');
            $table->unique(['event_id', 'student_id']);
        });

        $migration = require database_path('migrations/2026_07_29_074409_add_event_foreign_index_to_attendances_table.php');
        $migration->up();
        $indexes = Schema::getIndexes('attendances');
        $migration->up();

        $this->assertSame($indexes, Schema::getIndexes('attendances'));

        Schema::table('attendances', function (Blueprint $table) {
            $table->dropUnique(['event_id', 'student_id']);
        });

        $this->assertTrue(Schema::hasIndex('attendances', ['event_id']));

        $migration->down();
        $migration->down();

        $this->assertFalse(Schema::hasIndex('attendances', 'attendances_event_foreign_index'));
    }
}
