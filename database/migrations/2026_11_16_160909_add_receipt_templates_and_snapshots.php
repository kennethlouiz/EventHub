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
        Schema::table('organizations', function (Blueprint $table): void {
            $table->json('receipt_template')->nullable();
        });

        Schema::table('event_registrations', function (Blueprint $table): void {
            $table->json('receipt_snapshot')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('event_registrations', function (Blueprint $table): void {
            $table->dropColumn('receipt_snapshot');
        });

        Schema::table('organizations', function (Blueprint $table): void {
            $table->dropColumn('receipt_template');
        });
    }
};
