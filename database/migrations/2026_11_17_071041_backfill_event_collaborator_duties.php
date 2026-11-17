<?php

use App\Support\OfficerDuties;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('event_collaborators')->whereNull('duties')->update(['duties' => json_encode([...OfficerDuties::ALL, 'receipt_templates'], JSON_THROW_ON_ERROR)]);
    }

    public function down(): void {}
};
