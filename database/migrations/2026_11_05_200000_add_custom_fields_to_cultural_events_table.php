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
        Schema::table('cultural_events', function (Blueprint $table) {
            $table->unsignedInteger('max_slots')->nullable()->after('schedule');
            $table->text('rules_guidelines')->nullable()->after('max_slots');
            $table->json('rubrics')->nullable()->after('rules_guidelines');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('cultural_events', function (Blueprint $table) {
            $table->dropColumn(['max_slots', 'rules_guidelines', 'rubrics']);
        });
    }
};

