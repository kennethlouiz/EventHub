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
        Schema::table('sport_teams', function (Blueprint $table) {
            $table->dropColumn([
                'eligibility_verified',
                'eligibility_verification_notes',
            ]);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('sport_teams', function (Blueprint $table) {
            $table->boolean('eligibility_verified')->default(false)->after('qualification_status');
            $table->text('eligibility_verification_notes')->nullable()->after('eligibility_verified');
        });
    }
};
