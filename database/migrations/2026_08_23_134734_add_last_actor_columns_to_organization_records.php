<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @var list<string>
     */
    private const TABLES = [
        'events',
        'evaluation_forms',
        'attendance_sessions',
        'event_registrations',
        'sport_matches',
        'sport_teams',
    ];

    public function up(): void
    {
        foreach (self::TABLES as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->nullableMorphs('last_actor');
                $table->string('last_actor_name')->nullable();
                $table->timestamp('last_acted_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        foreach (self::TABLES as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->dropMorphs('last_actor');
                $table->dropColumn(['last_actor_name', 'last_acted_at']);
            });
        }
    }
};
