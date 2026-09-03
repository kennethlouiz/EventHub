<?php

namespace App\Support;

class OfficerDuties
{
    public const EVENTS = 'events';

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
        self::EVENTS,
        self::PARTICIPANTS,
        self::ATTENDANCE,
        self::EVALUATIONS,
        self::CERTIFICATES,
        self::SPORTS,
        self::REPORTS,
    ];

    /**
     * @var array<string, string>
     */
    public const LABELS = [
        self::EVENTS => 'Events and registration forms',
        self::PARTICIPANTS => 'Participants and payments',
        self::ATTENDANCE => 'QR attendance',
        self::EVALUATIONS => 'Evaluation forms and results',
        self::CERTIFICATES => 'Certificate templates',
        self::SPORTS => 'Sports and tournaments',
        self::REPORTS => 'Reports and analytics',
    ];

    /**
     * More specific route prefixes first so events.participants is not treated as events.
     *
     * @var array<string, string>
     */
    private const ROUTE_DUTIES = [
        'organization.events.participants' => self::PARTICIPANTS,
        'organization.events.registration-form' => self::EVENTS,
        'organization.events.evaluation-form' => self::EVALUATIONS,
        'organization.events.evaluations' => self::EVALUATIONS,
        'organization.events.certificate' => self::CERTIFICATES,
        'organization.events.tournament' => self::SPORTS,
        'organization.events.attendance-sessions' => self::ATTENDANCE,
        'organization.events.announcements' => self::EVENTS,
        'organization.registrations' => self::PARTICIPANTS,
        'organization.participants' => self::PARTICIPANTS,
        'organization.attendance' => self::ATTENDANCE,
        'organization.evaluations' => self::EVALUATIONS,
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
     * @return list<array{id: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (string $id): array => [
                'id' => $id,
                'label' => self::LABELS[$id],
            ],
            self::ALL,
        );
    }

    public static function forRoute(?string $name): ?string
    {
        if ($name === null) {
            return null;
        }

        foreach (self::ROUTE_DUTIES as $prefix => $duty) {
            if ($name === $prefix || str_starts_with($name, $prefix.'.')) {
                return $duty;
            }
        }

        return null;
    }

    public static function landingRoute(string $duty): string
    {
        return self::LANDING_ROUTES[$duty] ?? 'organization.events.index';
    }

    /**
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
