<?php

namespace Tests\Unit;

use App\Support\OfficerDuties;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class OfficerDutiesTest extends TestCase
{
    public function test_options_returns_all_duties_with_labels(): void
    {
        $options = OfficerDuties::options();

        $this->assertCount(count(OfficerDuties::ALL), $options);

        foreach ($options as $option) {
            $this->assertArrayHasKey('id', $option);
            $this->assertArrayHasKey('label', $option);
            $this->assertContains($option['id'], OfficerDuties::ALL);
            $this->assertSame(OfficerDuties::LABELS[$option['id']], $option['label']);
        }
    }

    #[DataProvider('routeDutiesDataProvider')]
    public function test_for_route_maps_correct_duty(?string $routeName, ?string $expectedDuty): void
    {
        $this->assertSame($expectedDuty, OfficerDuties::forRoute($routeName));
    }

    public static function routeDutiesDataProvider(): array
    {
        return [
            'null route returns null' => [null, null],
            'unknown route returns null' => ['student.dashboard', null],
            'organization events index is included' => ['organization.events.index', null],
            'organization events show is included' => ['organization.events.show', null],
            'event creation requires edit event' => ['organization.events.store', OfficerDuties::EVENTS],
            'registration form is independent' => ['organization.events.registration-form.update', OfficerDuties::REGISTRATION_FORM],
            'registration switch requires registration form' => ['organization.events.toggle-registration', OfficerDuties::REGISTRATION_FORM],
            'registration responses export is independent' => ['organization.events.registration-responses.export', OfficerDuties::REGISTRATION_RESPONSES],
            'announcements are independent' => ['organization.events.announcements.store', OfficerDuties::ANNOUNCEMENTS],
            'attendance page requires attendance' => ['organization.events.attendance', OfficerDuties::ATTENDANCE],
            'attendance export requires attendance' => ['organization.events.attendance.export', OfficerDuties::ATTENDANCE],
            'competition details require sports' => ['organization.events.competition-details', OfficerDuties::SPORTS],
            'cultural scoring requires sports' => ['organization.events.cultural.scores.store', OfficerDuties::SPORTS],
            'competition teams require sports' => ['organization.events.competition-teams.store', OfficerDuties::SPORTS],
            'certificate listing requires certificates' => ['organization.certificates', OfficerDuties::CERTIFICATES],
            'nested participants takes precedence over events' => [
                'organization.events.participants',
                OfficerDuties::PARTICIPANTS,
            ],
            'nested participants child route takes precedence' => [
                'organization.events.participants.export',
                OfficerDuties::PARTICIPANTS,
            ],
            'attendance route returns attendance' => [
                'organization.events.attendance-sessions.show',
                OfficerDuties::ATTENDANCE,
            ],
            'evaluations route returns evaluations' => [
                'organization.events.evaluation-form',
                OfficerDuties::EVALUATIONS,
            ],
            'certificates route returns certificates' => [
                'organization.events.certificate',
                OfficerDuties::CERTIFICATES,
            ],
            'sports tournament returns sports' => [
                'organization.events.tournament',
                OfficerDuties::SPORTS,
            ],
            'reports returns reports' => [
                'organization.reports',
                OfficerDuties::REPORTS,
            ],
        ];
    }

    public function test_landing_route_returns_appropriate_destination(): void
    {
        $this->assertSame('organization.events.index', OfficerDuties::landingRoute(OfficerDuties::EVENTS));
        $this->assertSame('organization.participants', OfficerDuties::landingRoute(OfficerDuties::PARTICIPANTS));
        $this->assertSame('organization.attendance', OfficerDuties::landingRoute(OfficerDuties::ATTENDANCE));
        $this->assertSame('organization.evaluations', OfficerDuties::landingRoute(OfficerDuties::EVALUATIONS));
        $this->assertSame('organization.sports', OfficerDuties::landingRoute(OfficerDuties::SPORTS));
        $this->assertSame('organization.reports', OfficerDuties::landingRoute(OfficerDuties::REPORTS));
        $this->assertSame('organization.events.index', OfficerDuties::landingRoute('nonexistent_duty'));
    }

    public function test_sanitize_filters_invalid_duties_and_removes_duplicates(): void
    {
        $input = ['events', 'invalid_duty', 'events', 'attendance', 123];
        $sanitized = OfficerDuties::sanitize($input);

        $this->assertSame(['events', 'attendance'], $sanitized);
    }

    public function test_sanitize_decodes_json_string(): void
    {
        $json = json_encode(['sports', 'reports', 'invalid_entry']);
        $sanitized = OfficerDuties::sanitize($json);

        $this->assertSame(['sports', 'reports'], $sanitized);
    }

    public function test_sanitize_handles_null_and_malformed_input(): void
    {
        $this->assertSame([], OfficerDuties::sanitize(null));
        $this->assertSame([], OfficerDuties::sanitize('not a json'));
        $this->assertSame([], OfficerDuties::sanitize([]));
    }
}
