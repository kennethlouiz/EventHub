<?php

namespace Database\Seeders;

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Student;
// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * Populate development/demo accounts and randomized event lifecycle examples.
 *
 * Not a production provisioning or idempotent rerun procedure: fixed identities
 * can conflict on repeat execution. Account defaults originate in factories;
 * never treat seeded credentials as acceptable production credentials.
 */
class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        Admin::factory()->create([
            'name' => 'Admin User',
            'email' => 'admin@eventhub.test',
        ]);

        Organization::factory()->create([
            'name' => 'Computer Science Society',
            'email' => 'organization@eventhub.test',
            'department' => 'CCS',
            'acronym' => 'CSS',
            'status' => 'approved',
        ]);

        Student::factory()->create([
            'name' => 'Student User',
            'email' => 'student@eventhub.test',
            'department' => 'CCS',
            'student_number' => '2024-0001',
        ]);

        // Additional accounts so directories, participant lists, and dashboards
        // have realistic volume to display.
        Organization::factory()->count(7)->create();
        Student::factory()->count(40)->create();

        $this->call(EventSeeder::class);
    }
}
