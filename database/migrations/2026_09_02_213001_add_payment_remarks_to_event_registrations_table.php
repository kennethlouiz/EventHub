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
        Schema::table('event_registrations', function (Blueprint $table) {
            if (! Schema::hasColumn('event_registrations', 'payment_status')) {
                $table->string('payment_status', 30)->nullable()->default('unpaid')->after('fee_paid_at');
            }
            if (! Schema::hasColumn('event_registrations', 'payment_remarks')) {
                $table->string('payment_remarks')->nullable()->after('payment_status');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('event_registrations', function (Blueprint $table) {
            $columnsToDrop = [];
            if (Schema::hasColumn('event_registrations', 'payment_remarks')) {
                $columnsToDrop[] = 'payment_remarks';
            }
            if (Schema::hasColumn('event_registrations', 'payment_status')) {
                $columnsToDrop[] = 'payment_status';
            }
            if (! empty($columnsToDrop)) {
                $table->dropColumn($columnsToDrop);
            }
        });
    }
};
