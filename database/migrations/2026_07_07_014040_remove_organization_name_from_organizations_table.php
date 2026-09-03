<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('organizations')
            ->whereNotNull('organization_name')
            ->where('organization_name', '!=', '')
            ->update([
                'name' => DB::raw('organization_name'),
            ]);

        Schema::table('organizations', function (Blueprint $table) {
            $table->dropColumn('organization_name');
        });
    }

    public function down(): void
    {
        Schema::table('organizations', function (Blueprint $table) {
            $table->string('organization_name')->nullable()->after('department');
        });

        DB::table('organizations')->update([
            'organization_name' => DB::raw('name'),
        ]);
    }
};
