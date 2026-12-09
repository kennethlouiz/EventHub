<?php

namespace App\Support;

use Illuminate\Support\Facades\Http;
use InvalidArgumentException;

/**
 * Resolve synthetic target identifiers and fixture defaults for the load harness.
 *
 * These settings are not production capacity guarantees; isolation is enforced
 * at target endpoints and by StressTestIsolation, not by a test case title.
 */
class StressTestConfiguration
{
    public static function eventId(): int
    {
        $eventId = filter_var(config('volttest.event_id'), FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1],
        ]);

        if ($eventId === false) {
            throw new InvalidArgumentException('Set VOLTTEST_EVENT_ID to the event ID printed by StressTestSeeder.');
        }

        $target = rtrim((string) config('volttest.base_url'), '/');
        if (parse_url($target, PHP_URL_SCHEME) !== 'http'
            || ! in_array(parse_url($target, PHP_URL_HOST), ['127.0.0.1', 'localhost'], true)
            || ! in_array(parse_url($target, PHP_URL_PORT), [18080, 18090, 19090], true)) {
            throw new InvalidArgumentException('VoltTest must target the loopback isolated deployment or its SSH tunnel.');
        }

        $response = Http::acceptJson()->connectTimeout(5)->timeout(10)->withoutRedirecting()->get($target.'/_stress/status');
        if (! $response->successful() || $response->json('protocol') !== 'eventhub-stress-v1'
            || $response->json('event_id') !== $eventId
            || ! preg_match('/^eventhub-stress-[a-f0-9]{32}$/', (string) $response->json('run_id'))) {
            throw new InvalidArgumentException('The target did not confirm an isolated stress deployment with the selected event.');
        }

        return $eventId;
    }
}
