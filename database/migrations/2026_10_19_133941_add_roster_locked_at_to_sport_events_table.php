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
            $table->timestamp('roster_locked_at')->nullable()->after('qualification_finalized_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('sport_events', function (Blueprint $table) {
            $table->dropColumn('roster_locked_at');
        });
    }
};
