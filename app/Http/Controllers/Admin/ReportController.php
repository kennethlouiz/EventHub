<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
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
        $totalRegistrations = EventRegistration::query()->active()->count();
        $totalAttendances = Attendance::query()->count();

        $avgParticipation = $totalRegistrations > 0
            ? round(($totalAttendances / $totalRegistrations) * 100, 1)
            : 0.0;

        $approvedOrganizations = Organization::query()->where('status', 'approved')->count();
        $activeOrganizations = Organization::query()
            ->where('status', 'approved')
            ->whereHas('events')
            ->count();

        $activeOrgsRate = $approvedOrganizations > 0
            ? round(($activeOrganizations / $approvedOrganizations) * 100, 1)
            : 0.0;

        return Inertia::render('admin/reports', [
            'summary' => [
                'total_students' => Student::count(),
                'total_organizations' => Organization::count(),
                'total_events' => Event::count(),
                'total_registrations' => $totalRegistrations,
                'avg_participation_rate' => $avgParticipation,
                'active_orgs_rate' => $activeOrgsRate,
            ],
            'registrationGrowth' => $this->registrationGrowth(),
            'studentsByDepartment' => $this->studentsByDepartment(),
            'topOrganizations' => $this->topOrganizations(),
        ]);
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
     * @return list<array{id: int, name: string, events_count: int}>
     */
    private function topOrganizations(): array
    {
        return Organization::query()
            ->where('status', 'approved')
            ->withCount('events')
            ->orderByDesc('events_count')
            ->limit(5)
            ->get()
            ->map(fn (Organization $organization) => [
                'id' => $organization->id,
                'name' => $organization->acronym
                    ?? $organization->organization_name
                    ?? $organization->name,
                'events_count' => $organization->events_count,
            ])
            ->values()
            ->all();
    }
}
