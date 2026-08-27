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
        Schema::table('sport_matches', function (Blueprint $table) {
            $table->string('phase')->default('main')->after('round')->index();
            $table->string('result_type')->default('normal')->after('away_score');
            $table->foreignId('awarded_winner_team_id')
                ->nullable()
                ->after('result_type')
                ->constrained('sport_teams')
                ->nullOnDelete();
            $table->string('bracket_key')->nullable()->after('awarded_winner_team_id');
            $table->foreignId('winner_to_match_id')
                ->nullable()
                ->after('bracket_key')
                ->constrained('sport_matches')
                ->nullOnDelete();
            $table->string('winner_to_slot')->nullable()->after('winner_to_match_id');
            $table->foreignId('loser_to_match_id')
                ->nullable()
                ->after('winner_to_slot')
                ->constrained('sport_matches')
                ->nullOnDelete();
            $table->string('loser_to_slot')->nullable()->after('loser_to_match_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('sport_matches', function (Blueprint $table) {
            $table->dropConstrainedForeignId('loser_to_match_id');
            $table->dropColumn('loser_to_slot');
            $table->dropConstrainedForeignId('winner_to_match_id');
            $table->dropColumn('winner_to_slot');
            $table->dropColumn('bracket_key');
            $table->dropConstrainedForeignId('awarded_winner_team_id');
            $table->dropColumn(['result_type', 'phase']);
        });
    }
};
