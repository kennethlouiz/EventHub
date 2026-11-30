<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\EvaluationAnswer;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportTeam;
use App\Models\Student;
use App\Support\Departments;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class ReportController extends Controller
{
    /**
     * Show platform-wide reports and analytics.
     */
    public function index(Request $request): Response
    {
        Event::syncLifecycleStatuses();

        $filter = $this->resolveGrowthFilter($request);

        return Inertia::render('admin/reports', [
            'summary' => $this->computeSummary(),
            'eventsByStatus' => $this->eventsByStatus(),
            'eventsByCategory' => $this->eventsByCategory(),
            'growthFilter' => $filter['meta'],
            'registrationGrowth' => $this->registrationGrowth($filter),
            'studentGrowth' => $this->studentGrowth($filter),
            'registrationsByStatus' => $this->registrationsByStatus(),
            'registrationsByDepartment' => $this->registrationsByDepartment(),
            'topEvents' => $this->topEvents(),
            'competitionOverview' => $this->competitionOverview(),
            'ratingDistribution' => $this->ratingDistribution(),
            'organizationBreakdown' => $this->organizationBreakdown(),
            'studentsByDepartment' => $this->studentsByDepartment(),
            'studentsByYearLevel' => $this->studentsByYearLevel(),
            'topOrganizations' => $this->topOrganizations(),
            'recentEventPerformance' => $this->recentEventPerformance(),
        ]);
    }

    /**
     * @return list<array{status: string, label: string, total: int}>
     */
    private function eventsByStatus(): array
    {
        $counts = Event::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $statuses = [
            'published' => 'Published',
            'ongoing' => 'Ongoing',
            'completed' => 'Completed',
            'draft' => 'Draft',
            'cancelled' => 'Cancelled',
        ];

        return collect($statuses)->map(fn (string $label, string $key) => [
            'status' => $key,
            'label' => $label,
            'total' => (int) ($counts[$key] ?? 0),
        ])->values()->all();
    }

    /**
     * @return list<array{category: string, total: int}>
     */
    private function eventsByCategory(): array
    {
        return Event::query()
            ->selectRaw('category, COUNT(*) as total')
            ->whereNotNull('category')
            ->groupBy('category')
            ->orderByDesc('total')
            ->get()
            ->map(fn ($row) => [
                'category' => (string) $row->category,
                'total' => (int) $row->total,
            ])
            ->values()
            ->all();
    }

    /**
     * @return array{start: Carbon, end: Carbon, meta: array<string, mixed>}
     */
    private function resolveGrowthFilter(Request $request): array
    {
        $validated = $request->validate([
            'growth_range' => ['nullable', 'in:3m,6m,12m,year,all,custom'],
            'growth_from' => ['nullable', 'date'],
            'growth_to' => ['nullable', 'date', 'after_or_equal:growth_from'],
            'growth_status' => ['nullable', 'in:all,confirmed'],
        ]);

        $range = $validated['growth_range'] ?? '6m';
        $status = $validated['growth_status'] ?? 'all';
        $thisMonth = now()->startOfMonth();

        [$start, $end, $label] = match ($range) {
            '3m' => [$thisMonth->copy()->subMonths(2), $thisMonth->copy(), 'Last 3 Months'],
            '12m' => [$thisMonth->copy()->subMonths(11), $thisMonth->copy(), 'Last 12 Months'],
            'year' => [now()->startOfYear(), $thisMonth->copy(), 'This Year'],
            'all' => [
                Carbon::parse(
                    EventRegistration::query()->min('registered_at') ?? $thisMonth->copy()->subMonths(5),
                )->startOfMonth(),
                $thisMonth->copy(),
                'All Time',
            ],
            'custom' => [
                isset($validated['growth_from'])
                    ? Carbon::parse($validated['growth_from'])->startOfMonth()
                    : $thisMonth->copy()->subMonths(5),
                isset($validated['growth_to'])
                    ? Carbon::parse($validated['growth_to'])->startOfMonth()
                    : $thisMonth->copy(),
                'Custom Range',
            ],
            default => [$thisMonth->copy()->subMonths(5), $thisMonth->copy(), 'Last 6 Months'],
        };

        $maxMonths = 36;
        if ($start->diffInMonths($end) >= $maxMonths) {
            $start = $end->copy()->subMonths($maxMonths - 1);
        }

        return [
            'start' => $start,
            'end' => $end,
            'status' => $status,
            'meta' => [
                'range' => $range,
                'label' => $label.($status === 'confirmed' ? ' (confirmed only)' : ''),
                'from' => $start->format('Y-m-d'),
                'to' => $end->copy()->endOfMonth()->format('Y-m-d'),
                'status' => $status,
                'show_year' => $start->format('Y') !== $end->format('Y'),
            ],
        ];
    }

    /**
     * @param  array{start: Carbon, end: Carbon, status: string, meta: array<string, mixed>}  $filter
     * @return list<array{label: string, month: string, total: int}>
     */
    private function registrationGrowth(array $filter): array
    {
        $query = EventRegistration::query()
            ->whereBetween('registered_at', [$filter['start']->copy()->startOfMonth(), $filter['end']->copy()->endOfMonth()]);

        if ($filter['status'] === 'confirmed') {
            $query->where('status', 'registered');
        }

        return $this->bucketByMonth($filter, $query->pluck('registered_at'));
    }

    /**
     * @param  array{start: Carbon, end: Carbon, status: string, meta: array<string, mixed>}  $filter
     * @return list<array{label: string, month: string, total: int}>
     */
    private function studentGrowth(array $filter): array
    {
        $dates = Student::query()
            ->whereBetween('created_at', [$filter['start']->copy()->startOfMonth(), $filter['end']->copy()->endOfMonth()])
            ->pluck('created_at');

        return $this->bucketByMonth($filter, $dates);
    }

    /**
     * @param  array{start: Carbon, end: Carbon, status: string, meta: array<string, mixed>}  $filter
     * @param  Collection<int, mixed>  $dates
     * @return list<array{label: string, month: string, total: int}>
     */
    private function bucketByMonth(array $filter, Collection $dates): array
    {
        $counts = $dates
            ->map(fn ($date) => Carbon::parse($date)->format('Y-m'))
            ->countBy();

        $buckets = [];
        $cursor = $filter['start']->copy()->startOfMonth();
        $showYear = (bool) $filter['meta']['show_year'];

        while ($cursor->lte($filter['end'])) {
            $key = $cursor->format('Y-m');
            $buckets[] = [
                'label' => $cursor->format($showYear ? "M 'y" : 'M'),
                'month' => $key,
                'total' => (int) ($counts[$key] ?? 0),
            ];
            $cursor = $cursor->addMonth();
        }

        return $buckets;
    }

    /**
     * @return list<array{status: string, label: string, total: int}>
     */
    private function registrationsByStatus(): array
    {
        $counts = EventRegistration::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return [
            ['status' => 'registered', 'label' => 'Confirmed', 'total' => (int) ($counts['registered'] ?? 0)],
            ['status' => 'waitlisted', 'label' => 'Waitlisted', 'total' => (int) ($counts['waitlisted'] ?? 0)],
            ['status' => 'cancelled', 'label' => 'Cancelled', 'total' => (int) ($counts['cancelled'] ?? 0)],
        ];
    }

    /**
     * @return list<array{code: string, label: string, total: int}>
     */
    private function registrationsByDepartment(): array
    {
        $totals = [];

        EventRegistration::query()
            ->join('students', 'students.id', '=', 'event_registrations.student_id')
            ->whereNotNull('students.department')
            ->selectRaw('students.department as department, COUNT(*) as total')
            ->groupBy('students.department')
            ->get()
            ->each(function ($row) use (&$totals): void {
                $code = Departments::resolveCode((string) $row->department);

                if ($code !== null) {
                    $totals[$code] = ($totals[$code] ?? 0) + (int) $row->total;
                }
            });

        arsort($totals);

        return collect($totals)
            ->map(fn (int $total, string $code) => [
                'code' => $code,
                'label' => Departments::label($code),
                'total' => $total,
            ])
            ->values()
            ->all();
    }

    /**
     * @return list<array{id: int, title: string, organization_name: string, registrations_count: int, max_participants: int|null, fill_rate: float|null}>
     */
    private function topEvents(): array
    {
        return Event::query()
            ->with('organization')
            ->withCount('registrations')
            ->orderByDesc('registrations_count')
            ->limit(5)
            ->get()
            ->filter(fn (Event $event) => $event->registrations_count > 0)
            ->map(fn (Event $event): array => [
                'id' => $event->id,
                'title' => $event->title,
                'organization_name' => $event->organization?->acronym ?? $event->organization?->name ?? 'N/A',
                'registrations_count' => (int) $event->registrations_count,
                'max_participants' => $event->max_participants,
                'fill_rate' => $event->max_participants
                    ? round(($event->registrations_count / $event->max_participants) * 100, 1)
                    : null,
            ])
            ->values()
            ->all();
    }

    /**
     * @return array{sport_events: int, sport_teams: int, cultural_events: int, cultural_entries: int, finalized_cultural: int}
     */
    private function competitionOverview(): array
    {
        return [
            'sport_events' => SportEvent::query()->count(),
            'sport_teams' => SportTeam::query()->count(),
            'cultural_events' => CulturalEvent::query()->count(),
            'cultural_entries' => CulturalEntry::query()->count(),
            'finalized_cultural' => CulturalEvent::query()
                ->whereNotNull('finalized_at')
                ->orWhereHas('swissTournament', fn ($query) => $query->where('status', 'finalized'))
                ->count(),
        ];
    }

    /**
     * @return list<array{rating: int, total: int}>
     */
    private function ratingDistribution(): array
    {
        $counts = EvaluationAnswer::query()
            ->whereNotNull('answer_rating')
            ->selectRaw('answer_rating, COUNT(*) as total')
            ->groupBy('answer_rating')
            ->pluck('total', 'answer_rating');

        return collect([5, 4, 3, 2, 1])
            ->map(fn (int $rating) => ['rating' => $rating, 'total' => (int) ($counts[$rating] ?? 0)])
            ->all();
    }

    /**
     * @return array{statuses: list<array{label: string, total: int}>, affiliations: list<array{label: string, total: int}>}
     */
    private function organizationBreakdown(): array
    {
        $institutional = Organization::query()->where('affiliation_type', 'institutional')->count();

        return [
            'statuses' => [
                ['label' => 'Approved', 'total' => Organization::query()->where('status', 'approved')->count()],
                ['label' => 'Pending', 'total' => Organization::query()->where('status', 'pending')->count()],
                ['label' => 'Suspended', 'total' => Organization::query()->whereNotNull('suspended_at')->count()],
            ],
            'affiliations' => [
                ['label' => 'Institutional', 'total' => $institutional],
                ['label' => 'College / Department', 'total' => Organization::query()->count() - $institutional],
            ],
        ];
    }

    /**
     * @return list<array{code: string, label: string, total: int}>
     */
    private function studentsByDepartment(): array
    {
        $totals = [];

        Student::query()
            ->selectRaw('department, COUNT(*) as total')
            ->whereNotNull('department')
            ->groupBy('department')
            ->get()
            ->each(function ($row) use (&$totals): void {
                $code = Departments::resolveCode((string) $row->department) ?? (string) $row->department;
                $totals[$code] = ($totals[$code] ?? 0) + (int) $row->total;
            });

        arsort($totals);

        return collect($totals)
            ->map(fn (int $total, string $code) => [
                'code' => $code,
                'label' => Departments::label($code),
                'total' => $total,
            ])
            ->values()
            ->all();
    }

    /**
     * @return list<array{year_level: string, total: int}>
     */
    private function studentsByYearLevel(): array
    {
        return Student::query()
            ->selectRaw('year_level, COUNT(*) as total')
            ->whereNotNull('year_level')
            ->groupBy('year_level')
            ->orderBy('year_level')
            ->get()
            ->map(fn ($row) => [
                'year_level' => (string) $row->year_level,
                'total' => (int) $row->total,
            ])
            ->values()
            ->all();
    }

    /**
     * @return list<array{id: int, name: string, events_count: int, registrations_count: int}>
     */
    private function topOrganizations(): array
    {
        return Organization::query()
            ->where('status', 'approved')
            ->withCount([
                'events',
                'events as total_registrations_count' => function ($query) {
                    $query->join('event_registrations', 'events.id', '=', 'event_registrations.event_id')
                        ->selectRaw('count(event_registrations.id)');
                },
            ])
            ->orderByDesc('events_count')
            ->limit(6)
            ->get()
            ->map(fn (Organization $organization) => [
                'id' => $organization->id,
                'name' => $organization->acronym ?? $organization->name,
                'events_count' => (int) $organization->events_count,
                'registrations_count' => (int) ($organization->total_registrations_count ?? 0),
            ])
            ->values()
            ->all();
    }

    /**
     * Recent platform events with high-level performance indicators.
     *
     * @return list<array<string, mixed>>
     */
    private function recentEventPerformance(): array
    {
        return Event::query()
            ->with(['organization'])
            ->withCount([
                'registrations',
                'registrations as confirmed_count' => fn ($q) => $q->where('status', 'registered'),
                'attendances',
            ])
            ->orderByDesc('start_datetime')
            ->limit(10)
            ->get()
            ->map(function (Event $event): array {
                $registrations = (int) $event->registrations_count;
                $attendances = (int) $event->attendances_count;
                $rate = $registrations > 0 ? round(($attendances / $registrations) * 100, 1) : 0.0;

                return [
                    'id' => $event->id,
                    'title' => $event->title,
                    'category' => $event->category,
                    'status' => $event->status,
                    'organization_name' => $event->organization?->acronym ?? $event->organization?->name ?? 'N/A',
                    'start_datetime' => $event->start_datetime?->toIso8601String(),
                    'venue' => $event->venue,
                    'registrations_count' => $registrations,
                    'confirmed_count' => (int) $event->confirmed_count,
                    'attendances_count' => $attendances,
                    'attendance_rate' => $rate,
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Download formatted executive platform PDF report.
     */
    public function exportPdf(Request $request): \Symfony\Component\HttpFoundation\Response
    {
        Event::syncLifecycleStatuses();

        $summary = $this->computeSummary();
        $eventsByStatus = $this->eventsByStatus();
        $eventsByCategory = $this->eventsByCategory();
        $filter = $this->resolveGrowthFilter($request);
        $studentsByDepartment = $this->studentsByDepartment();
        $studentsByYearLevel = $this->studentsByYearLevel();
        $topOrganizations = $this->topOrganizations();
        $recentEventPerformance = $this->recentEventPerformance();

        return Pdf::loadView('reports.admin', [
            'summary' => $summary,
            'eventsByStatus' => $eventsByStatus,
            'eventsByCategory' => $eventsByCategory,
            'studentsByDepartment' => $studentsByDepartment,
            'studentsByYearLevel' => $studentsByYearLevel,
            'topOrganizations' => $topOrganizations,
            'recentEventPerformance' => $recentEventPerformance,
            'growthFilter' => $filter['meta'],
            'registrationGrowth' => $this->registrationGrowth($filter),
            'registrationsByStatus' => $this->registrationsByStatus(),
            'registrationsByDepartment' => $this->registrationsByDepartment(),
            'topEvents' => $this->topEvents(),
            'competitionOverview' => $this->competitionOverview(),
            'ratingDistribution' => $this->ratingDistribution(),
            'organizationBreakdown' => $this->organizationBreakdown(),
            'generatedAt' => now(),
        ])->download('cspc-eventhub-admin-report-'.now()->format('Y-m-d').'.pdf');
    }

    /**
     * @return array<string, mixed>
     */
    private function computeSummary(): array
    {
        $totalRegistrations = EventRegistration::query()->count();
        $confirmedRegistrations = EventRegistration::query()->where('status', 'registered')->count();
        $waitlistedRegistrations = EventRegistration::query()->where('status', 'waitlisted')->count();
        $cancelledRegistrations = EventRegistration::query()->where('status', 'cancelled')->count();

        $totalAttendances = Attendance::query()->count();

        $approvedOrganizations = Organization::query()->where('status', 'approved')->count();
        $pendingOrganizations = Organization::query()->where('status', 'pending')->count();
        $suspendedOrganizations = Organization::query()->whereNotNull('suspended_at')->count();
        $activeOrganizations = Organization::query()
            ->where('status', 'approved')
            ->whereHas('events')
            ->count();

        $activeOrgsRate = $approvedOrganizations > 0
            ? round(($activeOrganizations / $approvedOrganizations) * 100, 1)
            : 0.0;

        $totalEvaluations = EvaluationResponse::query()->count();
        $avgRating = EvaluationAnswer::query()
            ->whereNotNull('answer_rating')
            ->avg('answer_rating');

        $completedStudents = Student::query()->whereNotNull('profile_completed_at')->count();
        $totalStudents = Student::count();
        $studentCompletionRate = $totalStudents > 0
            ? round(($completedStudents / $totalStudents) * 100, 1)
            : 0.0;

        return [
            'total_students' => $totalStudents,
            'student_profile_completion_rate' => $studentCompletionRate,
            'total_organizations' => Organization::count(),
            'approved_organizations' => $approvedOrganizations,
            'pending_organizations' => $pendingOrganizations,
            'suspended_organizations' => $suspendedOrganizations,
            'total_events' => Event::count(),
            'total_registrations' => $totalRegistrations,
            'confirmed_registrations' => $confirmedRegistrations,
            'waitlisted_registrations' => $waitlistedRegistrations,
            'cancelled_registrations' => $cancelledRegistrations,
            'total_check_ins' => $totalAttendances,
            'active_orgs_rate' => $activeOrgsRate,
            'total_evaluations' => $totalEvaluations,
            'average_rating' => $avgRating !== null ? round((float) $avgRating, 2) : null,
        ];
    }
}
