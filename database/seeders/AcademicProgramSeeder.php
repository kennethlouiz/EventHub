<?php

namespace Database\Seeders;

use App\Support\AcademicCatalog;
use Illuminate\Database\Seeder;

class AcademicProgramSeeder extends Seeder
{
    /**
     * Reuse the initial catalog/offering migration without overwriting matching rows.
     *
     * Both catalog seeders intentionally share the same migration up() operation.
     */
    public function run(): void
    {
        $migration = require database_path('migrations/2026_12_04_102041_seed_initial_academic_catalog.php');
        $migration->up();
        app(AcademicCatalog::class)->forget();
    }
}
