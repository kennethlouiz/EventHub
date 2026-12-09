<?php

namespace App\Support;

use App\Models\Event;
use Illuminate\Support\Facades\DB;
use LogicException;

/**
 * Guard synthetic traffic with a dedicated DB identity and per-run marker.
 *
 * Permits the named Docker MySQL target, or in-memory SQLite under testing.
 * Do not enable against operational data; cleanup and seeded identities are
 * part of the isolated harness contract in docs/testing.md.
 */
class StressTestIsolation
{
    public const EVENT_TITLE = 'LOAD TEST EVENT - DO NOT DELETE';

    public const GROUP_SIZE = 200;

    public static function enabled(): bool
    {
        if (! config('volttest.isolated.enabled') || ! preg_match('/^eventhub-stress-[a-f0-9]{32}$/', (string) config('volttest.isolated.run_id'))) {
            return false;
        }

        $connection = DB::connection();

        return ($connection->getDriverName() === 'mysql'
            && $connection->getDatabaseName() === 'eventhub_stress'
            && $connection->getConfig('host') === 'database')
            || (app()->environment('testing') && $connection->getDriverName() === 'sqlite' && $connection->getDatabaseName() === ':memory:');
    }

    /**
     * Fail closed when the isolated database/run marker contract is absent.
     *
     * @throws LogicException When the stress-test target is not explicitly isolated.
     */
    public static function ensureEnabled(): void
    {
        if (! self::enabled()) {
            throw new LogicException('Stress testing requires the isolated eventhub_stress database and a valid STRESS_RUN_ID.');
        }
    }

    public static function ensureEvent(Event $event): void
    {
        abort_unless($event->title === self::EVENT_TITLE && $event->organization?->email === 'testorg@eventhub.test', 404);
    }

    public static function capacityEvent(Event $event): Event
    {
        return Event::query()->where('organization_id', $event->organization_id)
            ->where('title', 'LOAD TEST CAPACITY EVENT')->firstOrFail();
    }

    public static function studentNumber(string $email, int $first, int $last): bool
    {
        return preg_match('/^teststudent_([1-9][0-9]*)@eventhub\.test$/', $email, $matches)
            && (int) $matches[1] >= $first && (int) $matches[1] <= $last;
    }
}
