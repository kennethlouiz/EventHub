<?php

namespace App\Support;

/**
 * Canonical officer grants and their navigation/route mappings.
 *
 * UI mappings describe available tools, while middleware checks these same duty IDs
 * on requests. EventCollaboration adds the separate organization-only receipt grant.
 */
class OfficerDuties
{
    public const EVENTS = 'events';

    public const REGISTRATION_FORM = 'registration_form';

    public const REGISTRATION_RESPONSES = 'registration_responses';

    public const ANNOUNCEMENTS = 'announcements';

    public const PARTICIPANTS = 'participants';

    public const ATTENDANCE = 'attendance';

    public const EVALUATIONS = 'evaluations';

    public const CERTIFICATES = 'certificates';

    public const SPORTS = 'sports';

    public const REPORTS = 'reports';

    /**
     * @var list<string>
     */
    public const ALL = [
        self::REGISTRATION_FORM,
        self::REGISTRATION_RESPONSES,
        self::PARTICIPANTS,
        self::ANNOUNCEMENTS,
        self::ATTENDANCE,
        self::EVALUATIONS,
        self::CERTIFICATES,
        self::EVENTS,
        self::SPORTS,
        self::REPORTS,
    ];

    /**
     * @var array<string, string>
     */
    public const LABELS = [
        self::EVENTS => 'Edit Event',
        self::REGISTRATION_FORM => 'Registration Form',
        self::REGISTRATION_RESPONSES => 'Registration Responses',
        self::ANNOUNCEMENTS => 'Announcements',
        self::PARTICIPANTS => 'Participants and payments',
        self::ATTENDANCE => 'QR Attendance',
        self::EVALUATIONS => 'Evaluation Form and results',
        self::CERTIFICATES => 'Certificate',
        self::SPORTS => 'Competition management',
        self::REPORTS => 'Reports and analytics',
    ];

    private const DESCRIPTIONS = [
        self::EVENTS => 'Create events, edit details, reschedule, archive, restore, and delete where permitted.',
        self::REGISTRATION_FORM => 'Build registration questions and open or pause registration.',
        self::REGISTRATION_RESPONSES => 'View and export answers submitted during registration.',
        self::PARTICIPANTS => 'View participants, export lists, and manage payment status.',
        self::ANNOUNCEMENTS => 'Publish and manage event announcements.',
        self::ATTENDANCE => 'Manage attendance sessions, scan QR codes, and export attendance.',
        self::EVALUATIONS => 'Build evaluation forms and view submitted feedback.',
        self::CERTIFICATES => 'Design certificate templates and export certificates.',
        self::SPORTS => 'Manage sports, judged contests, teams, and Campus Swiss tournaments.',
        self::REPORTS => 'View analytics and export organization reports.',
    ];

    /** @var array<string, string> */
    public const TAB_DUTIES = [
        'Registration Form' => self::REGISTRATION_FORM,
        'Registration Responses' => self::REGISTRATION_RESPONSES,
        'Participants' => self::PARTICIPANTS,
        'Announcements' => self::ANNOUNCEMENTS,
        'QR Attendance' => self::ATTENDANCE,
        'Evaluation Form' => self::EVALUATIONS,
        'Evaluation' => self::EVALUATIONS,
        'Evaluation Responses' => self::EVALUATIONS,
        'Certificate' => self::CERTIFICATES,
        'Receipt Template' => EventCollaboration::RECEIPTS,
        'Competition' => self::SPORTS,
        'Edit Event' => self::EVENTS,
        'Edit Competition' => self::SPORTS,
        'Reschedule' => self::EVENTS,
    ];

    /**
     * More specific route prefixes first so events.participants is not treated as events.
     *
     * @var array<string, string>
     */
    private const ROUTE_DUTIES = [
        'organization.events.participants' => self::PARTICIPANTS,
        'organization.events.registration-form' => self::REGISTRATION_FORM,
        'organization.events.registration-responses' => self::REGISTRATION_RESPONSES,
        'organization.events.toggle-registration' => self::REGISTRATION_FORM,
        'organization.events.evaluation-form' => self::EVALUATIONS,
        'organization.events.evaluation-responses' => self::EVALUATIONS,
        'organization.events.evaluations' => self::EVALUATIONS,
        'organization.events.certificate' => self::CERTIFICATES,
        'organization.events.tournament' => self::SPORTS,
        'organization.events.swiss' => self::SPORTS,
        'organization.events.cultural' => self::SPORTS,
        'organization.events.competition-teams' => self::SPORTS,
        'organization.events.competition-details' => self::SPORTS,
        'organization.events.attendance' => self::ATTENDANCE,
        'organization.events.attendance-sessions' => self::ATTENDANCE,
        'organization.events.announcements' => self::ANNOUNCEMENTS,
        'organization.registrations' => self::PARTICIPANTS,
        'organization.participants' => self::PARTICIPANTS,
        'organization.attendance' => self::ATTENDANCE,
        'organization.evaluations' => self::EVALUATIONS,
        'organization.certificates' => self::CERTIFICATES,
        'organization.sports' => self::SPORTS,
        'organization.reports' => self::REPORTS,
        'organization.events' => self::EVENTS,
    ];

    /**
     * @var array<string, string>
     */
    private const LANDING_ROUTES = [
        self::EVENTS => 'organization.events.index',
        self::PARTICIPANTS => 'organization.participants',
        self::ATTENDANCE => 'organization.attendance',
        self::EVALUATIONS => 'organization.evaluations',
        self::CERTIFICATES => 'organization.events.index',
        self::SPORTS => 'organization.sports',
        self::REPORTS => 'organization.reports',
    ];

    /**
     * @return list<array{id: string, label: string, description: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (string $id): array => [
                'id' => $id,
                'label' => self::LABELS[$id],
                'description' => self::DESCRIPTIONS[$id],
            ],
            self::ALL,
        );
    }

    /**
     * Resolve the first matching route prefix; event index/show deliberately require
     * no single duty here because their visible tools depend on per-event grants.
     */
    public static function forRoute(?string $name): ?string
    {
        if ($name === null || in_array($name, ['organization.events.index', 'organization.events.show'], true)) {
            return null;
        }

        foreach (self::ROUTE_DUTIES as $prefix => $duty) {
            if ($name === $prefix || str_starts_with($name, $prefix.'.')) {
                return $duty;
            }
        }

        return null;
    }

    /** Choose a duty landing page, falling back to the event list for unmapped tools. */
    public static function landingRoute(string $duty): string
    {
        return self::LANDING_ROUTES[$duty] ?? 'organization.events.index';
    }

    /**
     * Accept stored JSON or arrays, dropping unknown/non-string grants and duplicates.
     *
     * @return list<string>
     */
    public static function sanitize(mixed $duties): array
    {
        if (is_string($duties)) {
            $decoded = json_decode($duties, true);
            $duties = is_array($decoded) ? $decoded : [];
        }

        if (! is_array($duties)) {
            return [];
        }

        return array_values(array_unique(array_values(array_filter(
            $duties,
            fn (mixed $duty): bool => is_string($duty) && in_array($duty, self::ALL, true),
        ))));
    }
}
