<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('organization_officers')->orderBy('id')->chunkById(100, function ($officers): void {
            foreach ($officers as $officer) {
                $duties = json_decode($officer->duties ?? '[]', true);
                if (is_array($duties) && in_array('events', $duties, true)) {
                    DB::table('organization_officers')->where('id', $officer->id)->update([
                        'duties' => json_encode(array_values(array_unique([
                            ...$duties, 'registration_form', 'registration_responses', 'announcements',
                        ]))),
                    ]);
                }
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('organization_officers')->orderBy('id')->chunkById(100, function ($officers): void {
            foreach ($officers as $officer) {
                $duties = json_decode($officer->duties ?? '[]', true);
                if (! is_array($duties)) {
                    continue;
                }
                $newDuties = ['registration_form', 'registration_responses', 'announcements'];
                if (array_intersect($duties, $newDuties) !== []) {
                    DB::table('organization_officers')->where('id', $officer->id)->update([
                        'duties' => json_encode(array_values(array_unique([
                            ...array_diff($duties, $newDuties), 'events',
                        ]))),
                    ]);
                }
            }
        });
    }
};
