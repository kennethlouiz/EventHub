<?php

namespace App\Support;

use App\Models\Event;
use Illuminate\Support\Facades\DB;
use LogicException;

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
