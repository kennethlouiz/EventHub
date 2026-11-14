<?php

use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Support\OrganizationReportService;

test('dashboard csv export contains all report sections', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $student = Student::factory()->create(['name' => 'Juan Dela Cruz', 'department' => 'CCS']);

    EventRegistration::factory()->feePaid()->create([
        'event_id' => $event->id,
        'student_id' => $student->id,
        'status' => 'registered',
    ]);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.export'));

    $response->assertSuccessful()
        ->assertHeader('content-type', 'text/csv; charset=UTF-8');

    $content = $response->streamedContent();

    expect($content)->toContain('EVENT PERFORMANCE')
        ->toContain($event->title)
        ->toContain('REGISTRATIONS')
        ->toContain('Juan Dela Cruz')
        ->toContain('ATTENDANCE')
        ->toContain('EVALUATIONS');
});

test('dashboard csv export respects filters', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Included Seminar',
        'category' => 'seminar',
    ]);
    Event::factory()->create([
        'organization_id' => $organization->id,
        'title' => 'Excluded Academic',
        'category' => 'academic',
    ]);

    $content = $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.export', ['category' => 'seminar']))
        ->streamedContent();

    expect($content)->toContain('Included Seminar')->not->toContain('Excluded Academic');
});

test('event csv export neutralizes spreadsheet formula injection', function () {
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->create(['organization_id' => $organization->id]);
    $maliciousStudent = Student::factory()->create(['name' => '=SUM(A1:A2)', 'department' => 'CCS']);

    EventRegistration::factory()->create([
        'event_id' => $event->id,
        'student_id' => $maliciousStudent->id,
        'status' => 'registered',
    ]);

    $content = $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.export.csv', ['event' => $event->id]))
        ->streamedContent();

    expect($content)->toContain("'=SUM(A1:A2)")
        ->and($content)->not->toContain(PHP_EOL.'=SUM(A1:A2)');
});

test('event pdf export renders a pdf document', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $response = $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.export.pdf', ['event' => $event->id]));

    $response->assertSuccessful()
        ->assertHeader('content-type', 'application/pdf');

    expect(substr((string) $response->getContent(), 0, 4))->toBe('%PDF');
});
test('export routes are forbidden for events outside the organization', function () {
    $organization = Organization::factory()->create();
    $otherOrganization = Organization::factory()->create();
    $foreignEvent = Event::factory()->create(['organization_id' => $otherOrganization->id]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.export.csv', ['event' => $foreignEvent->id]))
        ->assertForbidden();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.export.pdf', ['event' => $foreignEvent->id]))
        ->assertForbidden();
});

test('event reports and csv include every selected schedule day', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'start_datetime' => '2027-11-17 08:00:00',
        'end_datetime' => '2027-11-20 16:00:00',
        'schedule_mode' => 'specific_days',
        'schedule_days' => [
            ['date' => '2027-11-17', 'start_time' => '08:00', 'end_time' => '12:00'],
            ['date' => '2027-11-20', 'start_time' => '10:00', 'end_time' => '16:00'],
        ],
    ]);

    $report = app(OrganizationReportService::class)->eventReport($event);
    expect($report['event']['schedule_days'])->toHaveCount(2)
        ->and($report['event']['schedule_description'])->toContain('Nov 17, 2027')->toContain('Nov 20, 2027')
        ->and($report['event']['schedule_description'])->not->toContain('Nov 18');
    $content = $this->actingAs($organization, 'organization')
        ->get(route('organization.reports.events.export.csv', ['event' => $event->id]))
        ->streamedContent();
    expect($content)->toContain('Full Schedule')->toContain('Nov 17, 2027')->toContain('Nov 20, 2027');
});
