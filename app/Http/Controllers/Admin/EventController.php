<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Organization;
use App\Support\Departments;
use App\Support\EventVerification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class EventController extends Controller
{
    /**
     * List all platform events with stats.
     */
    public function index(Request $request): Response
    {
        Event::syncLifecycleStatuses();

        $search = $request->string('search')->toString();
        $status = $request->string('status')->toString();
        $verification = $request->string('verification')->toString() === 'pending' ? 'pending' : 'all';
        $category = $request->string('category')->toString();
        $department = $request->string('department')->toString();
        $department = in_array($department, [...Departments::codes(), 'institutional', 'unassigned'], true) ? $department : 'all';
        $perPage = min(max($request->integer('per_page', 10), 5), 100);
        $sortBy = $request->string('sort_by', 'start_datetime')->toString();
        $sortDirection = strtolower($request->string('sort_direction', 'desc')->toString()) === 'asc' ? 'asc' : 'desc';

        $allowedSortColumns = [
            'title' => 'title',
            'start_datetime' => 'start_datetime',
            'status' => 'status',
            'registrations_count' => 'registrations_count',
            'created_at' => 'created_at',
        ];
        $orderColumn = $allowedSortColumns[$sortBy] ?? 'start_datetime';

        $events = Event::query()
            ->with('organization')
            ->withCount('registrations')
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('title', 'like', "%{$search}%")
                        ->orWhere('category', 'like', "%{$search}%")
                        ->orWhere('venue', 'like', "%{$search}%")
                        ->orWhereHas('organization', function ($orgQuery) use ($search) {
                            $orgQuery->where('name', 'like', "%{$search}%")
                                ->orWhere('acronym', 'like', "%{$search}%");
                        });
                });
            })
            ->when($verification === 'pending', function ($query) {
                $query->where('verification_status', EventVerification::PENDING);
            })
            ->when($verification !== 'pending' && $status !== '' && $status !== 'all', function ($query) use ($status) {
                $query->where('status', strtolower($status));
            })
            ->when($category !== '' && $category !== 'all', function ($query) use ($category) {
                $query->where('category', $category);
            })
            ->when($department !== 'all', function ($query) use ($department) {
                if ($department === 'institutional') {
                    $query->whereHas('organization', fn ($organizationQuery) => $organizationQuery->where('affiliation_type', Organization::AFFILIATION_INSTITUTIONAL));
                } elseif ($department === 'unassigned') {
                    $knownValues = array_values(array_unique(array_merge(...array_map(Departments::storedValues(...), Departments::codes()))));
                    $query->where(function ($eventQuery) use ($knownValues) {
                        $eventQuery->whereDoesntHave('organization')
                            ->orWhereHas('organization', fn ($organizationQuery) => $organizationQuery
                                ->where(function ($unassignedQuery) use ($knownValues) {
                                    $unassignedQuery->where(function ($collegeQuery) use ($knownValues) {
                                        $collegeQuery->where('affiliation_type', Organization::AFFILIATION_COLLEGE)
                                            ->where(function ($missingQuery) use ($knownValues) {
                                                $missingQuery->whereNull('department')
                                                    ->orWhereNotIn('department', $knownValues);
                                            });
                                    })->orWhereNull('affiliation_type')
                                        ->orWhereNotIn('affiliation_type', Organization::AFFILIATION_TYPES);
                                }));
                    });
                } else {
                    $query->whereHas('organization', fn ($organizationQuery) => $organizationQuery
                        ->where('affiliation_type', Organization::AFFILIATION_COLLEGE)
                        ->whereIn('department', Departments::storedValues($department)));
                }
            })
            ->orderBy($orderColumn, $sortDirection)
            ->paginate($perPage)
            ->withQueryString();

        $statusCounts = Event::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $departmentCounts = [];
        $institutionalCount = 0;
        $unassignedCount = 0;
        $affiliationCounts = Event::query()
            ->leftJoin('organizations', 'events.organization_id', '=', 'organizations.id')
            ->selectRaw('organizations.affiliation_type, organizations.department, COUNT(*) as total')
            ->groupBy('organizations.affiliation_type', 'organizations.department')
            ->get();

        foreach ($affiliationCounts as $affiliationCount) {
            $count = (int) $affiliationCount->total;
            if ($affiliationCount->affiliation_type === Organization::AFFILIATION_INSTITUTIONAL) {
                $institutionalCount += $count;

                continue;
            }

            $code = $affiliationCount->affiliation_type === Organization::AFFILIATION_COLLEGE
                ? Departments::resolveCode($affiliationCount->department)
                : null;
            if ($code === null) {
                $unassignedCount += $count;
            } else {
                $departmentCounts[$code] = ($departmentCounts[$code] ?? 0) + $count;
            }
        }

        return Inertia::render('admin/events', [
            'events' => EventResource::collection($events),
            'stats' => [
                'total' => Event::count(),
                'pending' => Event::query()->where('verification_status', EventVerification::PENDING)->count(),
                'ongoing' => (int) ($statusCounts['ongoing'] ?? 0),
                'completed' => (int) ($statusCounts['completed'] ?? 0),
                'cancelled' => (int) ($statusCounts['cancelled'] ?? 0),
            ],
            'departmentCounts' => $departmentCounts,
            'institutionalCount' => $institutionalCount,
            'unassignedCount' => $unassignedCount,
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
                'verification' => $verification,
                'category' => $category ?: 'all',
                'department' => $department,
                'per_page' => $perPage,
                'sort_by' => $sortBy,
                'sort_direction' => $sortDirection,
            ],
        ]);
    }

    /**
     * Update event moderation state (status or featured flag).
     */
    public function update(Request $request, Event $event): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['sometimes', Rule::in(['draft', 'published', 'ongoing', 'completed', 'cancelled'])],
            'is_featured' => ['sometimes', 'boolean'],
        ]);

        $this->abortIfPendingReview($event);

        if (in_array($validated['status'] ?? null, ['published', 'ongoing'], true)
            && $event->verification_status !== EventVerification::VERIFIED) {
            throw ValidationException::withMessages([
                'status' => 'Only verified events can be published.',
            ]);
        }

        if (($validated['status'] ?? null) === 'published' && $event->verification_status === EventVerification::VERIFIED) {
            EventVerification::assertVenueAvailable($event);
        }

        $event->update($validated);
        $event->notifyRegistrantsIfCancelled();

        return back()->with('toast_success', 'Event updated.');
    }

    /**
     * Delete an event from the platform.
     */
    public function destroy(Event $event): RedirectResponse
    {
        $this->abortIfPendingReview($event);

        $event->delete();

        return back()->with('toast_success', 'Event removed.');
    }

    /**
     * Events waiting for verification are only decided from the review page.
     */
    private function abortIfPendingReview(Event $event): void
    {
        if ($event->verification_status === EventVerification::PENDING) {
            throw ValidationException::withMessages([
                'event' => 'Review this event before changing it.',
            ]);
        }
    }

    /**
     * Show event details for administrator.
     */
    public function show(Request $request, Event $event): Response
    {
        return app(\App\Http\Controllers\Student\EventController::class)->show($request, $event);
    }
}
