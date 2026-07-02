<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('competition_kind')->nullable()->after('category');
        });

        DB::table('events')->where('category', 'sports')->update([
            'category' => 'competition',
            'competition_kind' => 'sports',
        ]);

        DB::table('events')->where('category', 'cultural')->update([
            'category' => 'competition',
            'competition_kind' => 'cultural',
        ]);

        DB::table('events')
            ->where('category', 'competition')
            ->whereNull('competition_kind')
            ->update(['competition_kind' => 'sports']);
    }

    public function down(): void
    {
        DB::table('events')->where('category', 'competition')->where('competition_kind', 'sports')->update([
            'category' => 'sports',
        ]);

        DB::table('events')->where('category', 'competition')->where('competition_kind', 'cultural')->update([
            'category' => 'cultural',
        ]);

        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn('competition_kind');
        });
    }
};
