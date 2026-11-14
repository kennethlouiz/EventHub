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
        Schema::table('registration_questions', function (Blueprint $table): void {
            $table->boolean('allows_other')->default(false);
        });
        Schema::table('registration_answers', function (Blueprint $table): void {
            $table->json('selected_options')->nullable();
            $table->text('other_text')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('registration_answers', function (Blueprint $table): void {
            $table->dropColumn(['selected_options', 'other_text']);
        });
        Schema::table('registration_questions', function (Blueprint $table): void {
            $table->dropColumn('allows_other');
        });
    }
};
