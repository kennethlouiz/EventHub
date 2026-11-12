<?php

use Illuminate\Database\QueryException;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

test('MySQL competition migration preserves legacy data and enables transactions and row locking', function () {
    if (getenv('RUN_COMPETITION_MYSQL_TESTS') !== '1' || ! extension_loaded('pdo_mysql')) {
        $this->markTestSkipped('Set RUN_COMPETITION_MYSQL_TESTS=1 to verify isolated MySQL storage.');
    }
    $original = DB::getDefaultConnection();
    $database = 'eventhub_swiss_test_'.bin2hex(random_bytes(5));
    $this->assertMatchesRegularExpression('/^eventhub_swiss_test_[a-f0-9]{10}$/', $database);
    $base = [...config('database.connections.mysql'), 'url' => null, 'database' => 'information_schema', 'prefix' => '', 'engine' => 'MyISAM'];
    config(['database.connections.swiss_admin' => $base]);
    $admin = DB::connection('swiss_admin');
    $admin->statement("CREATE DATABASE `$database` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    try {
        config(['database.connections.swiss_storage' => [...$base, 'database' => $database]]);
        DB::setDefaultConnection('swiss_storage');
        Schema::clearResolvedInstance('db.schema');
        foreach (['events', 'sport_events', 'cultural_events', 'students', 'event_registrations'] as $table) {
            Schema::create($table, fn (Blueprint $blueprint) => $blueprint->id());
        }
        $legacy = require database_path('migrations/2026_11_12_120636_create_swiss_tournament_tables.php');
        $legacy->up();
        DB::table('cultural_events')->insert(['id' => 1, 'competition_format' => 'swiss']);
        DB::table('swiss_tournaments')->insert(['id' => 1, 'cultural_event_id' => 1, 'configuration' => json_encode(['round_count' => 7, 'max_players' => 32]), 'status' => 'setup', 'revision' => 2]);
        foreach ([1, 2] as $id) {
            DB::table('swiss_players')->insert(['id' => $id, 'swiss_tournament_id' => 1, 'name' => "Legacy player $id", 'seed' => $id]);
        }
        DB::table('swiss_rounds')->insert(['id' => 1, 'swiss_tournament_id' => 1, 'number' => 1, 'status' => 'draft']);
        DB::table('swiss_pairings')->insert(['id' => 1, 'swiss_round_id' => 1, 'board' => 1, 'white_player_id' => 1, 'black_player_id' => 2]);
        $tables = ['events', 'sport_events', 'cultural_events', 'students', 'event_registrations', 'swiss_tournaments', 'swiss_players', 'swiss_rounds', 'swiss_pairings', 'swiss_audits'];
        $snapshots = [];
        foreach ($tables as $table) {
            $fields = Schema::getColumnListing($table);
            $snapshots[$table] = [$fields, DB::table($table)->orderBy('id')->get($fields)->toJson()];
        }
        $storage = require database_path('migrations/2026_11_12_174001_ensure_transactional_competition_storage.php');
        $storage->up();
        $ownership = require database_path('migrations/2026_11_12_174007_add_sport_ownership_to_swiss_tournaments.php');
        $ownership->up();
        foreach ($tables as $table) {
            expect(strtolower((string) DB::table('information_schema.tables')->where('table_schema', $database)->where('table_name', $table)->value('engine')))->toBe('innodb');
            [$fields, $rows] = $snapshots[$table];
            expect(DB::table($table)->orderBy('id')->get($fields)->toJson())->toBe($rows);
        }
        expect(DB::table('swiss_tournaments')->value('sport_event_id'))->toBeNull();
        expect(collect(Schema::getForeignKeys('swiss_tournaments'))->pluck('columns')->all())->toContain(['sport_event_id'], ['cultural_event_id']);
        DB::beginTransaction();
        DB::table('swiss_tournaments')->where('id', 1)->update(['revision' => 99]);
        DB::rollBack();
        expect(DB::table('swiss_tournaments')->value('revision'))->toBe(2);
        config(['database.connections.swiss_competing' => [...$base, 'database' => $database]]);
        $second = DB::connection('swiss_competing');
        $second->statement('SET SESSION innodb_lock_wait_timeout = 1');
        DB::beginTransaction();
        DB::table('swiss_tournaments')->where('id', 1)->lockForUpdate()->first();
        $second->beginTransaction();
        try {
            $second->table('swiss_tournaments')->where('id', 1)->lockForUpdate()->first();
            $this->fail('A second transaction acquired an already-held tournament lock.');
        } catch (QueryException $exception) {
            expect((int) $exception->errorInfo[1])->toBe(1205);
        } finally {
            $second->rollBack();
            DB::rollBack();
        }
        expect(DB::table('swiss_pairings')->count())->toBe(1);
    } finally {
        DB::setDefaultConnection($original);
        Schema::clearResolvedInstance('db.schema');
        DB::purge('swiss_storage');
        DB::purge('swiss_competing');
        $admin->statement("DROP DATABASE `$database`");
        DB::purge('swiss_admin');
    }
});
