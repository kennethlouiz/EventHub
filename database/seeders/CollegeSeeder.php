<?php

namespace Database\Seeders;

use App\Support\AcademicCatalog;
use Illuminate\Database\Seeder;

class CollegeSeeder extends Seeder
{
    /**
     * Reuse the insert-or-ignore initial catalog data migration and clear scoped cache.
     *
     * Existing matching entries are retained; rerunning does not reset administrator
     * edits to their original catalog values.
     */
    public function run(): void
    {
        $migration = require database_path('migrations/2026_12_04_102041_seed_initial_academic_catalog.php');
        $migration->up();
        app(AcademicCatalog::class)->forget();
    }
}
