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
        Schema::table('sport_events', function (Blueprint $table) {
            $table->boolean('allow_draws')->default(true)->after('bracket_format');
            $table->string('playoff_format')->default('none')->after('allow_draws');
            $table->unsignedSmallInteger('playoff_qualifiers')->nullable()->after('playoff_format');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('sport_events', function (Blueprint $table) {
            $table->dropColumn([
                'allow_draws',
                'playoff_format',
                'playoff_qualifiers',
            ]);
        });
    }
};
