<?php

namespace Database\Seeders;

use App\Models\User;
// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        User::factory()->admin()->create([
            'name' => 'Admin User',
            'email' => 'admin@eventhub.test',
        ]);

        User::factory()->organizer()->create([
            'name' => 'Organizer User',
            'email' => 'organizer@eventhub.test',
        ]);

        User::factory()->student()->create([
            'name' => 'Student User',
            'email' => 'student@eventhub.test',
        ]);
    }
}
