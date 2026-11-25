<?php

use App\Http\Controllers\Organization\AttendanceController;
use App\Models\Admin;
use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Services\AttendanceQrService;
use App\Support\StressTestIsolation;
use App\VoltTests\AdminManagementStressTest;
use App\VoltTests\AttendanceQrStressTest;
use App\VoltTests\AttendanceReportExportStressTest;
use App\VoltTests\AttendanceScanStressTest;
use App\VoltTests\CertificateAccessStressTest;
use App\VoltTests\EventCatalogNavigationStressTest;
use App\VoltTests\EventRegistrationSpikeTest;
use App\VoltTests\ParticipantPaymentStressTest;
use Illuminate\Database\Connection;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use VoltTest\Laravel\Scenarios\LaravelScenario;
use VoltTest\Laravel\VoltTestManager;
use VoltTest\Scenario;

beforeEach(function () {
    config(['volttest.isolated.enabled' => true, 'volttest.isolated.run_id' => 'eventhub-stress-'.str_repeat('a', 32), 'inertia.ssr.enabled' => false]);
    Notification::fake();
});

function stressWorkflowFixture(): array
{
    $organization = Organization::factory()->create(['email' => 'testorg@eventhub.test', 'department' => 'CCS', 'password' => 'password123']);
    $event = Event::factory()->published()->create([
        'organization_id' => $organization->id, 'title' => StressTestIsolation::EVENT_TITLE,
        'start_datetime' => now()->startOfDay(), 'end_datetime' => now()->addDay(), 'registration_deadline' => now()->addDay(),
        'fee' => 150, 'max_participants' => 5000, 'accepts_registrations' => true,
        'allowed_departments' => null, 'allowed_programs' => null, 'is_featured' => false,
    ]);
    $session = AttendanceSession::factory()->open()->create(['event_id' => $event->id, 'session_date' => now()->toDateString()]);

    return [$organization, $event, $session];
}

test('isolation status is unavailable unless explicitly enabled with a valid run id', function (bool $enabled, ?string $runId) {
    config(['volttest.isolated.enabled' => $enabled, 'volttest.isolated.run_id' => $runId]);
    $this->getJson('/_stress/status')->assertNotFound();
})->with([[false, null], [false, 'eventhub-stress-'.str_repeat('a', 32)], [true, 'production']]);

test('isolation status identifies the seeded target without exposing credentials', function () {
    [, $event] = stressWorkflowFixture();
    $this->getJson('/_stress/status')->assertOk()->assertExactJson([
        'protocol' => 'eventhub-stress-v1', 'event_id' => $event->id, 'run_id' => config('volttest.isolated.run_id'),
    ]);
});

test('a production database cannot enable stress helpers even with the opt in flag', function () {
    $connection = Mockery::mock(Connection::class);
    $connection->shouldReceive('getDriverName')->andReturn('mysql');
    $connection->shouldReceive('getDatabaseName')->andReturn('eventhub');
    DB::shouldReceive('connection')->andReturn($connection);
    expect(StressTestIsolation::enabled())->toBeFalse();
});

test('registration verification detects missing writes and validates duplicates and full capacity rejection', function () {
    [$organization, $event] = stressWorkflowFixture();
    $student = Student::factory()->create(['email' => 'teststudent_201@eventhub.test']);
    $full = Event::factory()->published()->create([
        'organization_id' => $organization->id, 'title' => 'LOAD TEST CAPACITY EVENT', 'max_participants' => 1,
        'registration_deadline' => now()->addDay(), 'accepts_registrations' => true,
    ]);
    EventRegistration::factory()->create(['event_id' => $full->id, 'status' => 'registered']);
    $this->actingAs($student, 'student');
    $verify = route('stress.verify', ['event' => $event, 'workflow' => 'registration']);
    $this->postJson($verify)->assertConflict();
    $this->postJson(route('stress.prepare', ['event' => $event, 'workflow' => 'registration']))->assertOk()->assertJsonPath('capacity_event_id', $full->id);
    $this->post(route('student.events.register', $full))->assertRedirect();
    $this->postJson(route('stress.verify', ['event' => $event, 'workflow' => 'capacity']))->assertNoContent();
    $this->post(route('student.events.register', $event))->assertRedirect();
    $this->postJson($verify)->assertNoContent();
    $this->post(route('student.events.register', $event))->assertRedirect();
    $this->postJson($verify)->assertNoContent();
    expect($event->registrations()->count())->toBe(1)->and($full->registrations()->count())->toBe(1);
});

test('qr display verification tolerates transport rollover while real scans still reject expired tokens', function () {
    $this->travelTo(Carbon::createFromTimestamp(intdiv(now()->timestamp, 10) * 10 + 9, config('app.timezone')));
    $issuedAt = now()->toImmutable();
    [$organization, $event, $session] = stressWorkflowFixture();
    $student = Student::factory()->create(['email' => 'teststudent_1@eventhub.test']);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $student->id, 'status' => 'registered']);
    $this->actingAs($student, 'student');
    $token = $this->getJson(route('student.events.attendance-qr', $event))->assertOk()->json('token');
    $verify = route('stress.verify', ['event' => $event, 'workflow' => 'qr']);
    $this->postJson($verify, ['token' => $token])->assertNoContent();
    $this->postJson($verify, ['token' => 'tampered'])->assertConflict();
    $other = EventRegistration::factory()->create(['event_id' => $event->id, 'status' => 'registered']);
    $this->postJson($verify, ['token' => app(AttendanceQrService::class)->generate($other, $session)['token']])->assertConflict();
    $this->travelTo($issuedAt->addSeconds(20));
    $futureToken = app(AttendanceQrService::class)->generate($registration, $session)['token'];
    $this->travelTo($issuedAt);
    $this->postJson($verify, ['token' => $futureToken])->assertConflict();
    $this->travelTo($issuedAt->addSeconds(2));
    $this->postJson($verify, ['token' => $token])->assertNoContent();
    $this->actingAs($organization, 'organization')->postJson(route('organization.attendance.scan'), [
        'event_id' => $event->id, 'token' => $token,
    ])->assertUnprocessable()->assertJsonPath('code', 'invalid_token');
    $this->travelTo($issuedAt->addSeconds(21));
    $this->postJson($verify, ['token' => $token])->assertConflict();
});

test('scanner cycles create one attendance handle duplicate scans and reset only their own dummy student', function () {
    [$organization, $event, $session] = stressWorkflowFixture();
    $student = Student::factory()->create(['email' => 'teststudent_401@eventhub.test']);
    EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $student->id, 'status' => 'registered']);
    $other = Attendance::factory()->create(['event_id' => $event->id, 'attendance_session_id' => $session->id]);
    $this->actingAs($organization, 'organization');
    $verify = route('stress.verify', ['event' => $event, 'workflow' => 'attendance']);
    $this->postJson($verify, ['email' => $student->email])->assertConflict();
    for ($cycle = 0; $cycle < 2; $cycle++) {
        $token = $this->postJson(route('stress.prepare', ['event' => $event, 'workflow' => 'attendance']), ['email' => $student->email])->assertOk()->json('token');
        $body = ['event_id' => $event->id, 'token' => $token];
        $this->postJson(route('organization.attendance.scan'), $body)->assertCreated()->assertJsonPath('code', 'checked_in');
        $this->postJson(route('organization.attendance.scan'), $body)->assertOk()->assertJsonPath('already_checked_in', true);
        $this->postJson($verify, ['email' => $student->email])->assertNoContent();
        expect($event->attendances()->where('student_id', $student->id)->count())->toBe(1);
        $this->assertModelExists($other);
    }
});

test('payment cycles require the real update and a persisted matching receipt', function () {
    [$organization, $event] = stressWorkflowFixture();
    $student = Student::factory()->create(['email' => 'teststudent_601@eventhub.test']);
    $registration = EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $student->id, 'status' => 'registered', 'payment_status' => 'unpaid', 'fee_paid_at' => null]);
    $this->actingAs($organization, 'organization');
    $verify = route('stress.verify', ['event' => $event, 'workflow' => 'payment']);
    $this->postJson(route('stress.prepare', ['event' => $event, 'workflow' => 'payment']), ['email' => $student->email])->assertOk()->assertJsonPath('registration_id', $registration->id);
    $this->postJson($verify, ['email' => $student->email])->assertConflict();
    $this->patchJson(route('organization.registrations.payment', [$event, $registration]), ['payment_status' => 'paid'])->assertRedirect();
    $this->postJson($verify, ['email' => $student->email])->assertNoContent();
    $registration->refresh()->update(['receipt_snapshot' => null]);
    $this->postJson($verify, ['email' => $student->email])->assertConflict();
});

test('report verification compares real CSV rows with a database snapshot and rejects corrupted exports', function () {
    [$organization, $event, $session] = stressWorkflowFixture();
    $student = Student::factory()->create(['course' => 'BSCS']);
    Attendance::factory()->create(['event_id' => $event->id, 'attendance_session_id' => $session->id, 'student_id' => $student->id]);
    $this->actingAs($organization, 'organization');
    $this->get(route('organization.events.attendance.export', $event))->assertOk()->assertDownload();
    $verify = route('stress.verify', ['event' => $event, 'workflow' => 'report']);
    $this->postJson($verify)->assertNoContent();
    $this->mock(AttendanceController::class)->shouldReceive('export')->once()->andReturn(response()->streamDownload(fn () => print ('invalid export'), 'bad.csv'));
    $this->postJson($verify)->assertConflict();
});

test('admin scenario verifies a real moderation update and refuses a different administrator', function () {
    [, $event] = stressWorkflowFixture();
    $admin = Admin::factory()->create(['email' => 'testadmin@eventhub.test']);
    $this->actingAs($admin, 'admin');
    $verify = route('stress.verify', ['event' => $event, 'workflow' => 'admin']);
    $this->postJson($verify)->assertConflict();
    $this->patchJson(route('admin.events.update', $event), ['is_featured' => true])->assertRedirect();
    $this->postJson($verify)->assertNoContent();
    $this->actingAs(Admin::factory()->create(), 'admin')->postJson($verify)->assertForbidden();
});

test('preparation refuses unrelated events wrong roles and students from a different workflow pool', function () {
    [$organization, $event] = stressWorkflowFixture();
    $student = Student::factory()->create(['email' => 'teststudent_1@eventhub.test']);
    $this->actingAs($student, 'student')->postJson(route('stress.prepare', ['event' => $event, 'workflow' => 'registration']))->assertForbidden();
    $this->postJson(route('stress.prepare', ['event' => $event, 'workflow' => 'attendance']), ['email' => 'teststudent_401@eventhub.test'])->assertForbidden();
    $unrelated = Event::factory()->create(['organization_id' => $organization->id]);
    $this->postJson(route('stress.prepare', ['event' => $unrelated, 'workflow' => 'registration']))->assertNotFound();
});

test('compiled volt scenario completes repeated cycles through the real HTTP routes', function (string $testClass, int $studentNumber) {
    [$organization, $event, $session] = stressWorkflowFixture();
    $this->withoutVite();
    $csrf = Mockery::mock(PreventRequestForgery::class, [$this->app, $this->app['encrypter']])
        ->makePartial()->shouldAllowMockingProtectedMethods();
    $csrf->shouldReceive('runningUnitTests')->andReturnFalse();
    $this->app->instance(PreventRequestForgery::class, $csrf);
    Admin::factory()->create(['email' => 'testadmin@eventhub.test', 'password' => 'password123']);
    $student = Student::factory()->create(['email' => 'teststudent_'.$studentNumber.'@eventhub.test', 'password' => 'password123']);
    if ($studentNumber !== 201) {
        EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $student->id, 'status' => 'registered']);
    }
    $sentinel = Student::factory()->create(['email' => 'teststudent_801@eventhub.test']);
    EventRegistration::factory()->create(['event_id' => $event->id, 'student_id' => $sentinel->id, 'status' => 'registered']);
    Attendance::factory()->create(['event_id' => $event->id, 'attendance_session_id' => $session->id, 'student_id' => $sentinel->id]);
    $capacity = Event::factory()->published()->create([
        'organization_id' => $organization->id, 'title' => 'LOAD TEST CAPACITY EVENT', 'max_participants' => 1,
        'registration_deadline' => now()->addDay(), 'accepts_registrations' => true,
    ]);
    EventRegistration::factory()->create(['event_id' => $capacity->id, 'student_id' => $sentinel->id, 'status' => 'registered']);
    config(['volttest.base_url' => 'http://127.0.0.1:18090', 'volttest.event_id' => $event->id]);
    Http::preventStrayRequests();
    Http::fake(['*' => Http::response(['protocol' => 'eventhub-stress-v1', 'event_id' => $event->id, 'run_id' => config('volttest.isolated.run_id')])]);
    $scenario = new Scenario('HTTP workflow');
    $manager = Mockery::mock(VoltTestManager::class);
    $manager->shouldReceive('scenario')->once()->andReturn(new LaravelScenario($scenario));
    (new $testClass)->define($manager);
    $definition = $scenario->toArray();
    $variables = ['email' => $student->email, 'password' => 'password123'];
    $cookies = [];
    for ($cycle = 0; $cycle < 2; $cycle++) {
        foreach ($definition['steps'] as $step) {
            $substitute = function (string $value) use (&$variables): string {
                return preg_replace_callback('/\$\{([a-z_]+)\}/', function (array $match) use (&$variables): string {
                    expect($variables)->toHaveKey($match[1]);

                    return (string) $variables[$match[1]];
                }, $value);
            };
            $request = $step['request'];
            $url = $substitute($request['url']);
            $body = $substitute($request['body'] ?? '');
            $server = [];
            foreach ($request['header'] ?? [] as $name => $value) {
                $server[$name === 'Content-Type' ? 'CONTENT_TYPE' : 'HTTP_'.strtoupper(str_replace('-', '_', $name))] = $substitute($value);
            }
            $parameters = [];
            $content = null;
            if (($server['CONTENT_TYPE'] ?? '') === 'application/json') {
                json_decode($body, true, flags: JSON_THROW_ON_ERROR);
                $content = $body;
            } else {
                parse_str($body, $parameters);
            }
            $response = $this->call($request['method'], $url, $parameters, $cookies, [], $server, $content);
            $this->assertSame($step['validate'][0]['expected'], $response->getStatusCode(), $testClass.' cycle '.$cycle.' '.$step['name'].' '.substr($response->getContent(), 0, 500));
            foreach ($response->headers->getCookies() as $cookie) {
                $cookies[$cookie->getName()] = $cookie->getValue();
            }
            foreach ($step['extract'] as $extract) {
                if ($extract['type'] === 'json') {
                    $variables[$extract['variable_name']] = data_get($response->json(), substr($extract['selector'], 2));
                } else {
                    $html = new DOMDocument;
                    @$html->loadHTML($response->getContent());
                    $variables[$extract['variable_name']] = (new DOMXPath($html))->evaluate('string(//meta[@name="csrf-token"]/@content)');
                    expect($variables[$extract['variable_name']])->not->toBeEmpty();
                }
            }
            $this->app['auth']->forgetGuards();
        }
    }
})->with([
    [EventRegistrationSpikeTest::class, 201],
    [AttendanceQrStressTest::class, 1],
    [AttendanceScanStressTest::class, 401],
    [ParticipantPaymentStressTest::class, 601],
    [AttendanceReportExportStressTest::class, 1],
    [AdminManagementStressTest::class, 1],
    [EventCatalogNavigationStressTest::class, 1],
    [CertificateAccessStressTest::class, 1],
]);
