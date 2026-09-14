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
        Schema::table('events', function (Blueprint $table) {
            if (! Schema::hasColumn('events', 'fee_exempted_departments')) {
                $table->json('fee_exempted_departments')->nullable()->after('fee');
            }
            if (! Schema::hasColumn('events', 'fee_exempted_programs')) {
                $table->json('fee_exempted_programs')->nullable()->after('fee_exempted_departments');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn(['fee_exempted_departments', 'fee_exempted_programs']);
        });
    }
};
