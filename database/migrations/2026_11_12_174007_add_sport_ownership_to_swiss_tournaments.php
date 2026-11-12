<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sport_events', fn (Blueprint $table) => $table->text('rules_guidelines')->nullable());
        Schema::table('swiss_tournaments', function (Blueprint $table): void {
            $table->unsignedBigInteger('cultural_event_id')->nullable()->change();
            $table->foreignId('sport_event_id')->nullable()->unique()->constrained()->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        if (DB::table('swiss_tournaments')->whereNotNull('sport_event_id')->exists()) {
            throw new RuntimeException('Sport-owned Swiss tournaments exist. Preserve or explicitly migrate them before reverting ownership.');
        }
        Schema::table('swiss_tournaments', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('sport_event_id');
            $table->unsignedBigInteger('cultural_event_id')->nullable(false)->change();
        });
        Schema::table('sport_events', fn (Blueprint $table) => $table->dropColumn('rules_guidelines'));
    }
};
