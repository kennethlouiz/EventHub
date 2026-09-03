<?php

use App\Support\PublicStoragePath;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('events')
            ->whereNotNull('banner_image')
            ->orderBy('id')
            ->chunkById(100, function ($events): void {
                foreach ($events as $event) {
                    $normalized = PublicStoragePath::toStoredPath($event->banner_image);

                    if ($normalized === $event->banner_image) {
                        continue;
                    }

                    DB::table('events')
                        ->where('id', $event->id)
                        ->update(['banner_image' => $normalized]);
                }
            });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Absolute URLs depended on APP_URL at write time; cannot reliably restore.
    }
};
