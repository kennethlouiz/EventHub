<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('cultural_events', function (Blueprint $table) {
            $table->timestamp('finalized_at')->nullable();
        });
        Schema::table('cultural_entries', function (Blueprint $table) {
            $table->string('participation_status')->default('pending');
        });

        $judgedCategories = DB::table('cultural_events')
            ->where(fn ($query) => $query->whereNull('competition_format')->orWhere('competition_format', '!=', 'swiss'))
            ->pluck('id');
        $finalizedCategories = DB::table('cultural_entries')->whereIn('cultural_event_id', $judgedCategories)
            ->whereNotNull('rank')->distinct()->pluck('cultural_event_id');

        DB::table('cultural_events')->whereIn('id', $finalizedCategories)->update(['finalized_at' => now()]);
        DB::table('cultural_entries')->whereIn('cultural_event_id', $finalizedCategories)->whereNotNull('rank')
            ->update(['participation_status' => 'participated']);
        DB::table('cultural_entries')->whereIn('cultural_event_id', $finalizedCategories)->where('rank', '>', 3)
            ->update(['rank' => null]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('cultural_entries', function (Blueprint $table) {
            $table->dropColumn('participation_status');
        });
        Schema::table('cultural_events', function (Blueprint $table) {
            $table->dropColumn('finalized_at');
        });
    }
};
