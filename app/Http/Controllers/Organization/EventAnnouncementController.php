<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreAnnouncementRequest;
use App\Http\Requests\Organization\UpdateAnnouncementRequest;
use App\Http\Resources\EventResource;
use App\Models\Announcement;
use App\Models\Event;
use App\Models\Organization;
use App\Notifications\EventAnnouncementNotification;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Manage event-scoped announcements under organization/event duty checks.
 *
 * Authorization verifies both the managed event and announcement ownership;
 * student notifications are a side effect of the announcement workflow.
 */
class EventAnnouncementController extends Controller
{
    /**
     * Show the announcement board for an event.
     */
    public function index(Request $request, Event $event): Response
    {
        Gate::forUser($this->organization())->authorize('view', $event);

        $event->load(['organization', 'collaborators', 'announcements']);

        return Inertia::render('organization/events/announcements', [
            'event' => new EventResource($event),
        ]);
    }

    /**
     * Post a new announcement for the event.
     */
    public function store(StoreAnnouncementRequest $request, Event $event): RedirectResponse
    {
        $this->authorizeEvent($event);

        $announcement = $event->announcements()->create($request->validated());
        $announcement->setRelation('event', $event);
        $event->notifyActiveRegistrants(new EventAnnouncementNotification($announcement));

        return back()->with('toast_success', 'Announcement posted.');
    }

    /**
     * Update the given announcement.
     */
    public function update(
        UpdateAnnouncementRequest $request,
        Event $event,
        Announcement $announcement,
    ): RedirectResponse {
        $this->authorizeAnnouncement($event, $announcement);

        $announcement->update($request->validated());

        return back()->with('toast_success', 'Announcement updated.');
    }

    /**
     * Remove the given announcement.
     */
    public function destroy(Request $request, Event $event, Announcement $announcement): RedirectResponse
    {
        $this->authorizeAnnouncement($event, $announcement);

        $announcement->delete();

        return back()->with('toast_success', 'Announcement deleted.');
    }

    private function organization(): Organization
    {
        return app(OrganizationContext::class)->organization();
    }

    private function authorizeEvent(Event $event): void
    {
        Gate::forUser($this->organization())->authorize('update', $event);
    }

    private function authorizeAnnouncement(Event $event, Announcement $announcement): void
    {
        $this->authorizeEvent($event);

        abort_unless($announcement->event_id === $event->id, 404);
    }
}
