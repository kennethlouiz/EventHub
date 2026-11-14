<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Support the event foreign key before the next migration replaces the unique index.
     */
    public function up(): void
    {
        if (! Schema::hasIndex('attendances', 'attendances_event_foreign_index')) {
            Schema::table('attendances', function (Blueprint $table) {
                $table->index('event_id', 'attendances_event_foreign_index');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasIndex('attendances', 'attendances_event_foreign_index')) {
            Schema::table('attendances', function (Blueprint $table) {
                $table->dropIndex('attendances_event_foreign_index');
            });
        }
    }
};
