<?php

use App\Support\StressTestConfiguration;
use App\VoltTests\AdminManagementStressTest;
use App\VoltTests\AttendanceQrStressTest;
use App\VoltTests\AttendanceReportExportStressTest;
use App\VoltTests\AttendanceScanStressTest;
use App\VoltTests\CertificateAccessStressTest;
use App\VoltTests\EventCatalogNavigationStressTest;
use App\VoltTests\EventRegistrationSpikeTest;
use App\VoltTests\ParticipantPaymentStressTest;
use Illuminate\Support\Facades\Http;
use VoltTest\Laravel\Scenarios\LaravelScenario;
use VoltTest\Laravel\VoltTestManager;
use VoltTest\Scenario;

test('volt scenarios use the configured event and preserve the selected target', function (string $testClass) {
    config(['volttest.base_url' => 'http://127.0.0.1:19090', 'volttest.event_id' => '73']);
    Http::preventStrayRequests();
    Http::fake(['http://127.0.0.1:19090/_stress/status' => Http::response([
        'protocol' => 'eventhub-stress-v1', 'event_id' => 73, 'run_id' => 'eventhub-stress-'.str_repeat('a', 32),
    ])]);
    $scenario = new Scenario('Configuration test');
    $manager = Mockery::mock(VoltTestManager::class);
    $manager->shouldReceive('scenario')->once()->andReturn(new LaravelScenario($scenario));
    $manager->shouldNotReceive('target');

    (new $testClass)->define($manager);

    $definition = $scenario->toArray();
    $steps = collect($definition['steps']);
    foreach ($steps as $step) {
        expect($step['request']['url'])->toStartWith('http://127.0.0.1:19090/');
    }
    expect($steps->first()['request']['url'])->toBe('http://127.0.0.1:19090/login');
    expect($steps->first()['extract'][0])->toMatchArray([
        'variable_name' => 'csrf_token', 'selector' => 'meta[name=csrf-token]', 'attribute' => 'content',
    ]);
    expect($steps[1]['request']['body'])->toContain('_token=${csrf_token}');
    expect($steps->pluck('request.url')->implode(' '))->toContain('73')->not->toContain('/41');
    expect($definition['auto_handle_cookies'])->toBeTrue();
    expect($steps->last()['request']['url'])->toBe('http://127.0.0.1:19090/logout');
    expect($steps->last()['request']['body'])->toContain('_token=${csrf_token}');

    if ($testClass === AttendanceQrStressTest::class) {
        expect($definition['data_config']['data_source'])->toEndWith('registered_students.csv');
    }
    expect($definition['weight'])->toBeGreaterThan(0);
    if ($testClass === EventRegistrationSpikeTest::class) {
        expect($steps->where('request.method', 'POST')->pluck('request.url')->implode(' '))->toContain('/73/registration/verify');
        expect($steps->where('request.method', 'POST')->pluck('request.url')->implode(' '))->toContain('/73/capacity/verify');
    }
})->with([
    AdminManagementStressTest::class,
    AttendanceScanStressTest::class,
    EventCatalogNavigationStressTest::class,
    AttendanceQrStressTest::class,
    CertificateAccessStressTest::class,
    AttendanceReportExportStressTest::class,
    ParticipantPaymentStressTest::class,
    EventRegistrationSpikeTest::class,
]);

test('volt scenarios reject missing or invalid event ids before defining requests', function (mixed $eventId) {
    config(['volttest.event_id' => $eventId]);

    expect(fn () => StressTestConfiguration::eventId())->toThrow(InvalidArgumentException::class, 'VOLTTEST_EVENT_ID');
})->with([null, '', 'abc', '1.5', '0', '-1']);

test('each write workflow has a disjoint 200 student fixture pool', function () {
    $groups = [];
    foreach (['registered_students', 'spike_students', 'attendance_students', 'payment_students'] as $file) {
        $rows = array_map('str_getcsv', file(base_path('tests/Fixtures/'.$file.'.csv'), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES));
        array_shift($rows);
        expect($rows)->toHaveCount(200);
        $groups[] = array_column($rows, 0);
    }
    $emails = array_merge(...$groups);
    expect(array_unique($emails))->toHaveCount(800);
    $all = array_map('str_getcsv', file(base_path('tests/Fixtures/students.csv'), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES));
    array_shift($all);
    expect(array_column($all, 0))->toBe($emails);
});

test('unsafe targets are rejected before making a request', function (string $target) {
    config(['volttest.event_id' => 73, 'volttest.base_url' => $target]);
    Http::fake();
    expect(fn () => StressTestConfiguration::eventId())->toThrow(InvalidArgumentException::class, 'loopback');
    Http::assertNothingSent();
})->with(['https://cspceventhub.tech', 'http://127.0.0.1:80', 'http://example.com:18080']);

test('a missing or mismatched isolation handshake prevents scenario definition', function (array $handshake) {
    config(['volttest.event_id' => 73, 'volttest.base_url' => 'http://127.0.0.1:18090']);
    Http::fake(['*' => Http::response($handshake)]);
    expect(fn () => StressTestConfiguration::eventId())->toThrow(InvalidArgumentException::class, 'confirm an isolated');
})->with([
    'missing' => [[]],
    'wrong event' => [['protocol' => 'eventhub-stress-v1', 'event_id' => 99, 'run_id' => 'eventhub-stress-'.str_repeat('a', 32)]],
    'wrong run' => [['protocol' => 'eventhub-stress-v1', 'event_id' => 73, 'run_id' => 'production']],
]);

test('the complete suite distributes its load using weights totaling one hundred', function () {
    config(['volttest.base_url' => 'http://127.0.0.1:18090', 'volttest.event_id' => 73]);
    Http::fake(['*' => Http::response(['protocol' => 'eventhub-stress-v1', 'event_id' => 73, 'run_id' => 'eventhub-stress-'.str_repeat('a', 32)])]);
    $weights = [];
    foreach ([EventRegistrationSpikeTest::class, AttendanceQrStressTest::class, AttendanceScanStressTest::class,
        ParticipantPaymentStressTest::class, AttendanceReportExportStressTest::class, AdminManagementStressTest::class,
        EventCatalogNavigationStressTest::class, CertificateAccessStressTest::class] as $testClass) {
        $scenario = new Scenario('Weight test');
        $manager = Mockery::mock(VoltTestManager::class);
        $manager->shouldReceive('scenario')->once()->andReturn(new LaravelScenario($scenario));
        (new $testClass)->define($manager);
        $weights[] = $scenario->toArray()['weight'];
    }
    expect(array_sum($weights))->toBe(100);
});
