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
        Schema::create('platform_settings', function (Blueprint $table) {
            $table->id();
            $table->string('site_name')->default('CSPC EventHub');
            $table->string('support_email')->default('support@cspc.edu.ph');
            $table->string('academic_year')->default('2025-2026');
            $table->string('semester')->default('2nd');
            $table->boolean('public_registration_enabled')->default(true);
            $table->boolean('event_auto_approval_enabled')->default(false);
            $table->unsignedInteger('max_registration_days')->default(30);
            $table->string('facebook_page_url')->nullable();
            $table->string('timezone')->default('Asia/Manila');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('platform_settings');
    }
};
