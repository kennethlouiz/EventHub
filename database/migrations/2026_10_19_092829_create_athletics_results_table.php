<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('athletics_results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sport_event_id')->constrained('sport_events')->cascadeOnDelete();
            $table->foreignId('sport_team_id')->constrained('sport_teams')->cascadeOnDelete();
            $table->foreignId('sport_team_member_id')->nullable()->constrained('sport_team_members')->nullOnDelete();
            $table->string('discipline');
            $table->string('status')->default('finished');
            $table->unsignedSmallInteger('place')->nullable();
            $table->decimal('mark', 10, 3)->nullable();
            $table->timestamps();

            $table->index(['sport_event_id', 'discipline']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('athletics_results');
    }
};
