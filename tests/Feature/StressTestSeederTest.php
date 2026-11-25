<?php

use App\Models\Admin;
use App\Models\Attendance;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Support\StressTestIsolation;
use Database\Seeders\StressTestSeeder;
use Illuminate\Support\Facades\Cache;

test('stress seeding refuses to write when isolation is disabled', function () {
    config(['volttest.isolated.enabled' => false]);
    expect(fn () => $this->seed(StressTestSeeder::class))->toThrow(LogicException::class, 'isolated');
    expect(Student::count())->toBe(0)->and(Organization::count())->toBe(0)->and(Admin::count())->toBe(0);
});

test('stress seeding creates the complete isolated fixture and audits require actual workflow verification', function () {
    config(['volttest.isolated.enabled' => true, 'volttest.isolated.run_id' => 'eventhub-stress-'.str_repeat('b', 32)]);
    $this->seed(StressTestSeeder::class);
    $event = Event::where('title', StressTestIsolation::EVENT_TITLE)->firstOrFail();
    expect(Student::count())->toBe(801)->and(Admin::where('email', 'testadmin@eventhub.test')->count())->toBe(1)
        ->and($event->registrations()->count())->toBe(601)->and($event->attendances()->count())->toBe(1)
        ->and((float) $event->fee)->toBe(150.0);
    foreach (['registered_students', 'spike_students', 'attendance_students', 'payment_students'] as $fixture) {
        $rows = array_map('str_getcsv', file(base_path('tests/Fixtures/'.$fixture.'.csv'), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES));
        array_shift($rows);
        foreach ($rows as [$email]) {
            $student = Student::where('email', $email)->firstOrFail();
            expect($event->registrations()->where('student_id', $student->id)->exists())->toBe($fixture !== 'spike_students');
        }
    }
    $this->artisan('volttest:verify-integrity', ['event' => $event->id])->assertSuccessful();
    $this->artisan('volttest:verify-integrity', ['event' => $event->id, '--require-workflows' => true])->assertFailed();
    foreach (['registration', 'capacity', 'qr', 'attendance', 'payment', 'report', 'admin'] as $workflow) {
        Cache::put('stress:'.config('volttest.isolated.run_id').':'.$workflow, 1);
    }
    $this->artisan('volttest:verify-integrity', ['event' => $event->id, '--require-workflows' => true])->assertSuccessful();
    $registration = EventRegistration::where('event_id', $event->id)->firstOrFail();
    $registration->update(['payment_status' => 'paid', 'fee_paid_at' => now(), 'receipt_snapshot' => null]);
    $this->artisan('volttest:verify-integrity', ['event' => $event->id])->assertFailed();
    $registration->update(['payment_status' => 'unpaid', 'fee_paid_at' => null]);
    $sentinel = Attendance::where('event_id', $event->id)->firstOrFail();
    EventRegistration::where('event_id', $event->id)->where('student_id', $sentinel->student_id)->delete();
    $this->artisan('volttest:verify-integrity', ['event' => $event->id])->assertFailed();
});
