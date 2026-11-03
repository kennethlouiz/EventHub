<?php

use App\Support\CspcIntramuralsRules;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('sport_events', function (Blueprint $table) {
            $table->json('locked_disciplines')->nullable()->after('qualification_finalized_at');
        });

        DB::table('sport_events')
            ->whereNotNull('roster_locked_at')
            ->get(['id', 'roster_locked_at'])
            ->each(function (object $row): void {
                $lockedAt = Carbon::parse($row->roster_locked_at)->toIso8601String();

                DB::table('sport_events')->where('id', $row->id)->update([
                    'locked_disciplines' => json_encode(
                        collect(array_keys(CspcIntramuralsRules::ATHLETICS_DISCIPLINES))
                            ->mapWithKeys(fn (string $discipline): array => [$discipline => $lockedAt])
                            ->all(),
                    ),
                ]);
            });

        Schema::table('sport_events', function (Blueprint $table) {
            $table->dropColumn('roster_locked_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('sport_events', function (Blueprint $table) {
            $table->timestamp('roster_locked_at')->nullable()->after('qualification_finalized_at');
        });

        Schema::table('sport_events', function (Blueprint $table) {
            $table->dropColumn('locked_disciplines');
        });
    }
};
