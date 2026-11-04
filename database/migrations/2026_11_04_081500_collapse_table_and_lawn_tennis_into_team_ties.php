<?php

use App\Support\BadmintonTeamTieConverter;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Collapse empty table tennis and lawn tennis splits into one event per gender.
     */
    public function up(): void
    {
        BadmintonTeamTieConverter::collapseEmptySplitEvents();
    }

    /**
     * Split events that already had matches stay in place, so this is not reversed.
     */
    public function down(): void
    {
        //
    }
};
