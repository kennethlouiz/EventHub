<?php

namespace Tests\Unit;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class QueueMigrationTest extends TestCase
{
    public function test_queue_tables_support_database_jobs_and_preserve_existing_jobs_on_retry(): void
    {
        $migration = require database_path('migrations/2026_11_13_121306_create_queue_tables.php');
        $migration->up();

        $jobId = DB::table('jobs')->insertGetId([
            'queue' => 'default',
            'payload' => '{}',
            'attempts' => 0,
            'reserved_at' => null,
            'available_at' => time(),
            'created_at' => time(),
        ]);

        $migration->up();

        $this->assertSame(1, DB::table('jobs')->where('id', $jobId)->count());
        $this->assertTrue(Schema::hasColumns('job_batches', ['id', 'pending_jobs', 'failed_job_ids', 'options']));
        $this->assertTrue(Schema::hasColumns('failed_jobs', ['uuid', 'connection', 'queue', 'payload', 'exception', 'failed_at']));

        $migration->down();
        $migration->down();

        $this->assertFalse(Schema::hasTable('jobs'));
        $this->assertFalse(Schema::hasTable('job_batches'));
        $this->assertFalse(Schema::hasTable('failed_jobs'));
    }
}
