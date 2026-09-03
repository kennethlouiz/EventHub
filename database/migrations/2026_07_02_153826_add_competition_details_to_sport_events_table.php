<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sport_events', function (Blueprint $table) {
            $table->string('sport_venue')->nullable()->after('format');
            $table->text('schedule')->nullable()->after('sport_venue');
            $table->text('officials')->nullable()->after('schedule');
            $table->string('bracket_format')->nullable()->after('officials');
        });
    }

    public function down(): void
    {
        Schema::table('sport_events', function (Blueprint $table) {
            $table->dropColumn(['sport_venue', 'schedule', 'officials', 'bracket_format']);
        });
    }
};
