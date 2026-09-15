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

        $events = Event::query()
            ->with('organization')
            ->withCount('registrations')
            ->when($request->string('search')->isNotEmpty(), function ($query) use ($request) {
                $query->where('title', 'like', '%'.$request->string('search')->toString().'%');
            })
            ->latest('start_datetime')
            ->paginate(10)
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
            'filters' => ['search' => $request->string('search')->toString()],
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
