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
            $table->string('verification_status')->default('not_submitted')->after('status');
            $table->string('proposal_path')->nullable()->after('verification_status');
        });

        DB::table('events')->update(['verification_status' => 'verified']);

        Schema::create('event_verification_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('action');
            $table->text('remarks')->nullable();
            $table->string('proposal_path');
            $table->nullableMorphs('actor');
            $table->string('actor_name');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_verification_reviews');

        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn(['verification_status', 'proposal_path']);
        });
    }
};
