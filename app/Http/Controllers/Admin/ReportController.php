<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Certificate;
use App\Models\EvaluationAnswer;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use Barryvdh\DomPDF\Facade\Pdf;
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

        return Inertia::render('admin/reports', [
            'summary' => $this->computeSummary(),
            'eventsByStatus' => $this->eventsByStatus(),
            'eventsByCategory' => $this->eventsByCategory(),
            'registrationGrowth' => $this->registrationGrowth(),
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
     * @return list<array{label: string, month: string, total: int}>
     */
    private function registrationGrowth(): array
    {
        return Collection::range(5, 0)
            ->map(function (int $monthsAgo): array {
                $month = now()->subMonths($monthsAgo)->startOfMonth();
                $start = $month->copy();
                $end = $month->copy()->endOfMonth();

                return [
                    'label' => $month->format('M'),
                    'month' => $month->format('Y-m'),
                    'total' => EventRegistration::query()
                        ->whereBetween('registered_at', [$start, $end])
                        ->count(),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * @return list<array{department: string, total: int}>
     */
    private function studentsByDepartment(): array
    {
        return Student::query()
            ->selectRaw('department, COUNT(*) as total')
            ->whereNotNull('department')
            ->groupBy('department')
            ->orderByDesc('total')
            ->get()
            ->map(fn ($row) => [
                'department' => (string) $row->department,
                'total' => (int) $row->total,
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
    public function exportPdf(): \Symfony\Component\HttpFoundation\Response
    {
        Event::syncLifecycleStatuses();

        $summary = $this->computeSummary();
        $eventsByStatus = $this->eventsByStatus();
        $eventsByCategory = $this->eventsByCategory();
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
        $paidRegistrations = EventRegistration::query()->whereNotNull('fee_paid_at')->count();

        $totalAttendances = Attendance::query()->count();
        $distinctAttendees = Attendance::query()->distinct('student_id')->count('student_id');

        $avgParticipation = $totalRegistrations > 0
            ? round(($totalAttendances / $totalRegistrations) * 100, 1)
            : 0.0;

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

        $totalCertificates = Certificate::query()->count();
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
            'paid_registrations' => $paidRegistrations,
            'total_check_ins' => $totalAttendances,
            'distinct_attendees' => $distinctAttendees,
            'avg_participation_rate' => $avgParticipation,
            'active_orgs_rate' => $activeOrgsRate,
            'total_certificates' => $totalCertificates,
            'total_evaluations' => $totalEvaluations,
            'average_rating' => $avgRating !== null ? round((float) $avgRating, 2) : null,
        ];
    }
}
