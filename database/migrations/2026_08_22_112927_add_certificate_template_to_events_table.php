<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('certificate_template')->nullable()->after('allowed_departments');
            $table->unsignedTinyInteger('certificate_name_offset_y')->default(48)->after('certificate_template');
            $table->unsignedSmallInteger('certificate_name_font_size')->default(48)->after('certificate_name_offset_y');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn([
                'certificate_template',
                'certificate_name_offset_y',
                'certificate_name_font_size',
            ]);
        });
    }
};
