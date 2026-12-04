<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Admin;
use App\Models\Attendance;
use App\Models\EvaluationAnswer;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Support\Departments;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Show the admin dashboard with real platform-wide counts and visual analytics.
     */
    public function index(Request $request): Response
    {
        Event::syncLifecycleStatuses();

        $totalUsers = Student::count() + Organization::count() + Admin::count();

        $eventStatusCounts = Event::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $ongoing = (int) ($eventStatusCounts['ongoing'] ?? 0);
        $completed = (int) ($eventStatusCounts['completed'] ?? 0);
        $cancelled = (int) ($eventStatusCounts['cancelled'] ?? 0);
        $published = (int) ($eventStatusCounts['published'] ?? 0);
        $draft = (int) ($eventStatusCounts['draft'] ?? 0);

        $totalRegistrations = EventRegistration::count();
        $totalAttendances = Attendance::count();
        $attendanceRate = $totalRegistrations > 0
            ? round(($totalAttendances / $totalRegistrations) * 100, 1)
            : 0.0;

        $avgRating = EvaluationAnswer::query()
            ->whereNotNull('answer_rating')
            ->avg('answer_rating');

        // Registration Growth trend over the last 6 months
        $registrationGrowth = Collection::range(5, 0)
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

        // Events distributed by category
        $eventsByCategory = Event::query()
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

        // Events distributed by status
        $eventsByStatus = [
            ['status' => 'published', 'label' => 'Published', 'total' => $published],
            ['status' => 'ongoing', 'label' => 'Ongoing', 'total' => $ongoing],
            ['status' => 'completed', 'label' => 'Completed', 'total' => $completed],
            ['status' => 'draft', 'label' => 'Draft', 'total' => $draft],
            ['status' => 'cancelled', 'label' => 'Cancelled', 'total' => $cancelled],
        ];

        // Students by Academic Department
        $studentsByDepartment = Student::query()
            ->selectRaw('department, COUNT(*) as total')
            ->whereNotNull('department')
            ->groupBy('department')
            ->orderByDesc('total')
            ->get()
            ->groupBy(fn ($row) => Departments::resolveCode($row->department) ?? $row->department)
            ->map(fn ($rows, string $code): array => [
                'department' => Departments::label($code),
                'total' => (int) $rows->sum('total'),
            ])
            ->sortByDesc('total')
            ->values()
            ->all();

        // Top Organizations by events & total registrations
        $topOrganizations = Organization::query()
            ->where('status', 'approved')
            ->withCount([
                'events',
                'events as total_registrations_count' => function ($query) {
                    $query->join('event_registrations', 'events.id', '=', 'event_registrations.event_id')
                        ->selectRaw('count(event_registrations.id)');
                },
            ])
            ->orderByDesc('events_count')
            ->limit(5)
            ->get()
            ->map(fn (Organization $org) => [
                'id' => $org->id,
                'name' => $org->acronym ?? $org->name,
                'events_count' => (int) $org->events_count,
                'registrations_count' => (int) ($org->total_registrations_count ?? 0),
            ])
            ->values()
            ->all();

        // Master calendar events
        $calendarEvents = Event::query()
            ->with(['organization', 'collaborators'])
            ->withCount(['registrations', 'attendances'])
            ->orderBy('start_datetime')
            ->get();

        return Inertia::render('admin/dashboard', [
            'stats' => [
                'total_users' => $totalUsers,
                'total_organizations' => Organization::count(),
                'ongoing_events' => $ongoing,
                'completed_events' => $completed,
                'cancelled_events' => $cancelled,
                'active_events' => $published + $ongoing,
                'total_registrations' => $totalRegistrations,
                'total_check_ins' => $totalAttendances,
                'attendance_rate' => $attendanceRate,
                'average_rating' => $avgRating !== null ? round((float) $avgRating, 1) : null,
            ],
            'registrationGrowth' => $registrationGrowth,
            'eventsByCategory' => $eventsByCategory,
            'eventsByStatus' => $eventsByStatus,
            'studentsByDepartment' => $studentsByDepartment,
            'topOrganizations' => $topOrganizations,
            'events' => EventResource::collection($calendarEvents),
        ]);
    }
}
