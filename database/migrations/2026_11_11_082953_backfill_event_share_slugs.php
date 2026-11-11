<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        $usedSlugs = array_fill_keys(
            DB::table('events')->whereNotNull('share_slug')->pluck('share_slug')->all(),
            true,
        );

        DB::table('events')->whereNull('share_slug')->orderBy('id')->chunkById(100, function ($events) use (&$usedSlugs): void {
            foreach ($events as $event) {
                $base = trim(Str::substr(Str::slug($event->title), 0, 150), '-');
                if ($base === '' || ctype_digit($base[0])) {
                    $base = 'event'.($base === '' ? '' : '-'.$base);
                }

                $slug = $base;
                $suffix = 2;
                while (isset($usedSlugs[$slug])) {
                    $slug = $base.'-'.$suffix++;
                }

                DB::table('events')->where('id', $event->id)->update(['share_slug' => $slug]);
                $usedSlugs[$slug] = true;
            }
        });
    }

    public function down(): void
    {
        DB::table('events')->whereNotNull('share_slug')->update(['share_slug' => null]);
    }
};
