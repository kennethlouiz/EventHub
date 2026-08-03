<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cultural_events', function (Blueprint $table) {
            $table->string('cultural_type')->nullable();
            $table->text('schedule')->nullable();
        });

        $rows = DB::table('cultural_events')->orderBy('id')->get();

        foreach ($rows as $row) {
            $contests = trim((string) ($row->contests ?? ''));
            $type = 'Dance';

            if ($contests !== '') {
                $parts = preg_split('/\s*,\s*/', $contests) ?: [];
                $first = trim((string) ($parts[0] ?? ''));

                if ($first !== '') {
                    $type = mb_substr($first, 0, 255);
                }
            }

            DB::table('cultural_events')->where('id', $row->id)->update([
                'cultural_type' => $type,
                'schedule' => $row->performance_schedule,
            ]);
        }

        Schema::create('cultural_events_temp', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->string('cultural_type');
            $table->string('venue')->nullable();
            $table->text('schedule')->nullable();
            $table->timestamps();

            $table->unique(['event_id', 'cultural_type']);
        });

        foreach (DB::table('cultural_events')->orderBy('id')->get() as $row) {
            DB::table('cultural_events_temp')->insert([
                'id' => $row->id,
                'event_id' => $row->event_id,
                'cultural_type' => $row->cultural_type ?: 'Dance',
                'venue' => $row->venue,
                'schedule' => $row->schedule,
                'created_at' => $row->created_at,
                'updated_at' => $row->updated_at,
            ]);
        }

        Schema::drop('cultural_events');
        Schema::rename('cultural_events_temp', 'cultural_events');
    }

    public function down(): void
    {
        Schema::create('cultural_events_temp', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->unique()->constrained('events')->cascadeOnDelete();
            $table->text('contests')->nullable();
            $table->text('contest_mechanics')->nullable();
            $table->text('judging_criteria')->nullable();
            $table->string('venue')->nullable();
            $table->text('judges')->nullable();
            $table->text('performance_schedule')->nullable();
            $table->timestamps();
        });

        foreach (DB::table('cultural_events')->orderBy('id')->get() as $row) {
            DB::table('cultural_events_temp')->insert([
                'id' => $row->id,
                'event_id' => $row->event_id,
                'contests' => $row->cultural_type,
                'contest_mechanics' => null,
                'judging_criteria' => null,
                'venue' => $row->venue,
                'judges' => null,
                'performance_schedule' => $row->schedule,
                'created_at' => $row->created_at,
                'updated_at' => $row->updated_at,
            ]);
        }

        Schema::drop('cultural_events');
        Schema::rename('cultural_events_temp', 'cultural_events');
    }
};
