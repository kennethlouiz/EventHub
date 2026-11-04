<?php

use App\Support\BadmintonTeamTieConverter;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Add lineup roles and replace empty split badminton events with one event per gender.
     */
    public function up(): void
    {
        Schema::table('sport_team_members', function (Blueprint $table) {
            $table->string('lineup_role')->nullable()->after('name');
        });

        BadmintonTeamTieConverter::collapseEmptySplitEvents();
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('sport_team_members', function (Blueprint $table) {
            $table->dropColumn('lineup_role');
        });
    }
};
