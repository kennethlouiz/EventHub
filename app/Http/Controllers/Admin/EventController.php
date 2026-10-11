<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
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
        $category = $request->string('category')->toString();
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
                        ->orWhereHas('organization', function ($orgQuery) use ($search) {
                            $orgQuery->where('name', 'like', "%{$search}%")
                                ->orWhere('acronym', 'like', "%{$search}%");
                        });
                });
            })
            ->when($status !== '' && $status !== 'all', function ($query) use ($status) {
                $query->where('status', strtolower($status));
            })
            ->when($category !== '' && $category !== 'all', function ($query) use ($category) {
                $query->where('category', $category);
            })
            ->orderBy($orderColumn, $sortDirection)
            ->paginate($perPage)
            ->withQueryString();

        $statusCounts = Event::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return Inertia::render('admin/events', [
            'events' => EventResource::collection($events),
            'stats' => [
                'total' => Event::count(),
                'ongoing' => (int) ($statusCounts['ongoing'] ?? 0),
                'completed' => (int) ($statusCounts['completed'] ?? 0),
                'cancelled' => (int) ($statusCounts['cancelled'] ?? 0),
            ],
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
                'category' => $category ?: 'all',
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

        $event->update($validated);
        $event->notifyRegistrantsIfCancelled();

        return back()->with('toast_success', 'Event updated.');
    }

    /**
     * Delete an event from the platform.
     */
    public function destroy(Event $event): RedirectResponse
    {
        $event->delete();

        return back()->with('toast_success', 'Event removed.');
    }

    /**
     * Show event details for administrator.
     */
    public function show(Request $request, Event $event): Response
    {
        return app(\App\Http\Controllers\Student\EventController::class)->show($request, $event);
    }
}
