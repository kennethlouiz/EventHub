<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasTable('sport_events') && ! Schema::hasColumn('sport_events', 'has_third_place_match')) {
            Schema::table('sport_events', function (Blueprint $table) {
                $table->boolean('has_third_place_match')->default(false)->after('bracket_format');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('sport_events') && Schema::hasColumn('sport_events', 'has_third_place_match')) {
            Schema::table('sport_events', function (Blueprint $table) {
                $table->dropColumn('has_third_place_match');
            });
        }
    }
};
