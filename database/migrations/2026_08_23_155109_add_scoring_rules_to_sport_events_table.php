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
            $table->unsignedSmallInteger('win_points')->default(3)->after('allow_draws');
            $table->unsignedSmallInteger('draw_points')->default(1)->after('win_points');
            $table->unsignedSmallInteger('loss_points')->default(0)->after('draw_points');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('sport_events', function (Blueprint $table) {
            $table->dropColumn(['win_points', 'draw_points', 'loss_points']);
        });
    }
};
