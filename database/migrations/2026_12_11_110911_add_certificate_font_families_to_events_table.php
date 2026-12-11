<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table): void {
            $table->string('certificate_name_font_family', 16)->default('serif');
            $table->string('certificate_body_font_family', 16)->default('serif');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table): void {
            $table->dropColumn(['certificate_name_font_family', 'certificate_body_font_family']);
        });
    }
};
