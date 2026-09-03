<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->timestamp('profile_completed_at')->nullable()->after('email_verified_at');
        });

        Schema::table('organizations', function (Blueprint $table) {
            $table->timestamp('profile_completed_at')->nullable()->after('email_verified_at');
        });

        // Backfill existing accounts so they are not disrupted by the new gate.
        DB::table('students')->update(['profile_completed_at' => now()]);
        DB::table('organizations')->update(['profile_completed_at' => now()]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn('profile_completed_at');
        });

        Schema::table('organizations', function (Blueprint $table) {
            $table->dropColumn('profile_completed_at');
        });
    }
};
