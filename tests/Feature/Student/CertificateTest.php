<?php

use App\Models\Certificate;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

test('guests are redirected from student certificates', function () {
    $this->get(route('student.certificates'))
        ->assertRedirect(route('login'));

    $certificate = Certificate::factory()->create();
    $this->get(route('student.certificates.image', $certificate))
        ->assertRedirect(route('login'));
});

test('student certificates page lists only their issued certificates', function () {
    $student = Student::factory()->create(['name' => 'Certificate Owner']);
    $other = Student::factory()->create();
    $event = Event::factory()->completed()->create(['title' => 'Summit 2026']);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $owned = Certificate::issueFor($event, $student);
    Certificate::issueFor($event, $other);

    $this->actingAs($student, 'student')
        ->get(route('student.certificates'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/certificates')
            ->has('certificates.data', 1)
            ->where('certificates.data.0.id', $owned->id)
            ->where('certificates.data.0.event_title', 'Summit 2026')
            ->where('certificates.data.0.student_name', 'Certificate Owner')
            ->where('studentName', 'Certificate Owner')
        );
});

test('issuing a certificate twice does not create a duplicate', function () {
    $event = Event::factory()->completed()->create();
    $student = Student::factory()->create();

    Certificate::issueFor($event, $student);
    Certificate::issueFor($event, $student);

    expect(
        Certificate::query()
            ->where('event_id', $event->id)
            ->where('student_id', $student->id)
            ->count(),
    )->toBe(1);
});

test('another student cannot see someone else certificates', function () {
    $owner = Student::factory()->create();
    $viewer = Student::factory()->create();
    $event = Event::factory()->completed()->create();

    $certificate = Certificate::issueFor($event, $owner);

    $this->actingAs($viewer, 'student')
        ->get(route('student.certificates'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('student/certificates')
            ->has('certificates.data', 0)
        );

    $this->get(route('student.certificates.image', $certificate))->assertNotFound();
    expect($certificate->fresh()->file_path)->toBeNull();
});

test('opening an older certificate saves one private image that survives later edits', function () {
    Storage::fake('private');
    Storage::fake('public');

    $student = Student::factory()->create(['name' => 'María Bernadette Santos-Concepcion Delos Reyes']);
    $event = Event::factory()->completed()->create(['title' => 'Student Leadership Summit']);
    $certificate = Certificate::issueFor($event, $student);
    $url = route('student.certificates.image', $certificate);

    expect($certificate->file_path)->toBeNull();
    $png = $this->actingAs($student, 'student')->get($url)->assertOk()->getContent();

    $path = $certificate->refresh()->file_path;
    Storage::disk('private')->assertExists($path);
    Storage::disk('public')->assertMissing($path);

    $student->update(['name' => 'Updated Name']);
    $event->update(['title' => 'Updated Title', 'certificate_size' => 'a4_portrait']);
    expect($this->get($url)->assertOk()->getContent() === $png)->toBeTrue()
        ->and(Mail::mailer('array')->getSymfonyTransport()->messages())->toBeEmpty();
});

test('an unavailable issued image is not regenerated from changed certificate details', function () {
    Storage::fake('private');
    Exceptions::fake();

    $student = Student::factory()->create();
    $certificate = Certificate::factory()->for($student)->create();
    $url = route('student.certificates.image', $certificate);

    $this->actingAs($student, 'student')->get($url)->assertOk();
    $path = $certificate->refresh()->file_path;
    Storage::disk('private')->delete($path);

    $this->get($url)->assertServiceUnavailable();
    Storage::disk('private')->assertMissing($path);
    expect($certificate->fresh()->file_path)->toBe($path);
});
