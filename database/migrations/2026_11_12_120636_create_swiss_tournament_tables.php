<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cultural_events', function (Blueprint $table) {
            $table->string('competition_format', 20)->default('judged');
        });
        Schema::create('swiss_tournaments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cultural_event_id')->unique()->constrained()->cascadeOnDelete();
            $table->json('configuration');
            $table->string('status')->default('setup');
            $table->unsignedInteger('revision')->default(0);
            $table->json('tie_decisions')->nullable();
            $table->timestamp('finalized_at')->nullable();
            $table->text('finish_reason')->nullable();
            $table->timestamps();
        });
        Schema::create('swiss_players', function (Blueprint $table) {
            $table->id();
            $table->foreignId('swiss_tournament_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('event_registration_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('department')->nullable();
            $table->unsignedInteger('seed');
            $table->boolean('withdrawn')->default(false);
            $table->timestamps();
            $table->unique(['swiss_tournament_id', 'student_id']);
            $table->index(['swiss_tournament_id', 'seed']);
        });
        Schema::create('swiss_rounds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('swiss_tournament_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('number');
            $table->string('status')->default('draft');
            $table->timestamp('published_at')->nullable();
            $table->json('pairing_snapshot')->nullable();
            $table->timestamps();
            $table->unique(['swiss_tournament_id', 'number']);
        });
        Schema::create('swiss_pairings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('swiss_round_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('board');
            $table->foreignId('white_player_id')->nullable()->constrained('swiss_players')->nullOnDelete();
            $table->foreignId('black_player_id')->nullable()->constrained('swiss_players')->nullOnDelete();
            $table->foreignId('bye_player_id')->nullable()->constrained('swiss_players')->nullOnDelete();
            $table->string('result')->nullable();
            $table->unsignedInteger('white_points')->default(0);
            $table->unsignedInteger('black_points')->default(0);
            $table->unsignedInteger('bye_points')->default(0);
            $table->timestamps();
            $table->unique(['swiss_round_id', 'board']);
        });
        Schema::create('swiss_audits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('swiss_tournament_id')->constrained()->cascadeOnDelete();
            $table->string('action');
            $table->string('actor_type');
            $table->unsignedBigInteger('actor_id');
            $table->string('actor_name');
            $table->text('reason')->nullable();
            $table->json('before')->nullable();
            $table->json('after')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('swiss_audits');
        Schema::dropIfExists('swiss_pairings');
        Schema::dropIfExists('swiss_rounds');
        Schema::dropIfExists('swiss_players');
        Schema::dropIfExists('swiss_tournaments');
        Schema::table('cultural_events', fn (Blueprint $table) => $table->dropColumn('competition_format'));
    }
};
