<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('organizations')->whereNotNull('receipt_template')->chunkById(100, function (Collection $organizations): void {
            foreach ($organizations as $organization) {
                $template = json_decode($organization->receipt_template, true);
                if (empty($template['image_path'])) {
                    continue;
                }

                DB::table('events')->where('organization_id', $organization->id)->whereNull('receipt_template')->where('receipt_template_mode', 'default')->update([
                    'receipt_template_mode' => 'custom',
                    'receipt_template' => $organization->receipt_template,
                ]);
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void {}
};
