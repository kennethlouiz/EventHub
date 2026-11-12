<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const TABLES = ['events', 'sport_events', 'cultural_events', 'students', 'event_registrations', 'swiss_tournaments', 'swiss_players', 'swiss_rounds', 'swiss_pairings', 'swiss_audits'];

    private const REFERENCES = [
        ['swiss_tournaments', 'cultural_event_id', 'cultural_events', 'cascade'],
        ['swiss_players', 'swiss_tournament_id', 'swiss_tournaments', 'cascade'],
        ['swiss_players', 'student_id', 'students', 'set null'],
        ['swiss_players', 'event_registration_id', 'event_registrations', 'set null'],
        ['swiss_rounds', 'swiss_tournament_id', 'swiss_tournaments', 'cascade'],
        ['swiss_pairings', 'swiss_round_id', 'swiss_rounds', 'cascade'],
        ['swiss_pairings', 'white_player_id', 'swiss_players', 'set null'],
        ['swiss_pairings', 'black_player_id', 'swiss_players', 'set null'],
        ['swiss_pairings', 'bye_player_id', 'swiss_players', 'set null'],
        ['swiss_audits', 'swiss_tournament_id', 'swiss_tournaments', 'cascade'],
    ];

    public function up(): void
    {
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            return;
        }
        foreach (self::REFERENCES as [$table, $column, $parent]) {
            if (DB::table("$table as child")->leftJoin("$parent as parent", "child.$column", '=', 'parent.id')
                ->whereNotNull("child.$column")->whereNull('parent.id')->exists()) {
                throw new RuntimeException("Cannot restore the $table.$column foreign key: orphan records must be reviewed first. No records have been removed.");
            }
        }
        foreach (self::TABLES as $table) {
            $engine = DB::table('information_schema.tables')->where('table_schema', DB::getDatabaseName())->where('table_name', $table)->value('engine');
            if (strtolower((string) $engine) !== 'innodb') {
                DB::statement("ALTER TABLE `$table` ENGINE=InnoDB");
            }
        }
        foreach (self::REFERENCES as [$table, $column, $parent, $delete]) {
            $exists = collect(Schema::getForeignKeys($table))->contains(fn (array $key): bool => $key['columns'] === [$column]);
            if (! $exists) {
                Schema::table($table, fn (Blueprint $blueprint) => $blueprint->foreign($column)->references('id')->on($parent)->onDelete($delete));
            }
        }
    }

    /** Transactional storage and restored integrity are intentionally retained on rollback. */
    public function down(): void {}
};
