<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('sport_events')
            ->where('sport_type', 'like', '%Chess%')
            ->update(['format' => 'team']);
    }

    public function down(): void
    {
        DB::table('sport_events')
            ->where('sport_type', 'like', '%Chess%')
            ->update(['format' => 'individual']);
    }
};
