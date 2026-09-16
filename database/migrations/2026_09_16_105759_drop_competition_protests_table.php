<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::dropIfExists('competition_protests');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // Table is not recreated. Restore from the original create migration if needed.
    }
};
