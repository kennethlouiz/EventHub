<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sport_team_members', function (Blueprint $table) {
            $table->foreignId('student_id')->nullable()->change();
            $table->string('name')->nullable()->after('student_id');
        });
    }

    public function down(): void
    {
        Schema::table('sport_team_members', function (Blueprint $table) {
            $table->dropColumn('name');
            $table->foreignId('student_id')->nullable(false)->change();
        });
    }
};
