<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreAttendanceSessionRequest;
use App\Http\Requests\Organization\UpdateAttendanceSessionRequest;
use App\Models\AttendanceSession;
use App\Models\Event;
use App\Models\Organization;
use App\Notifications\AttendanceClosedNotification;
use App\Notifications\AttendanceOpenedNotification;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Authorize manual attendance session CRUD and explicit open/close transitions.
 *
 * Event access and attendance duties are checked separately. System competition
 * roster sessions cannot be managed through the manual session actions.
 */
class AttendanceSessionController extends Controller
{
    /**
     * Create an attendance session for an event.
     */
    public function store(StoreAttendanceSessionRequest $request, Event $event): RedirectResponse
    {
        $this->authorizeAttendanceEvent($request, $event);
        $event->abortIfConcluded();

        $validated = $request->validated();
        $sortOrder = $validated['sort_order'] ?? ((int) $event->attendanceSessions()->max('sort_order') + 1);

        $session = $event->attendanceSessions()->create([
            'name' => $validated['name'],
            'status' => AttendanceSession::STATUS_SCHEDULED,
            'session_date' => $validated['session_date'] ?? null,
            'start_time' => $validated['start_time'] ?? null,
            'end_time' => $validated['end_time'] ?? null,
            'sort_order' => $sortOrder,
        ]);
        app(OrganizationContext::class)->stamp($session);

        return back()->with('toast_success', 'Attendance session created.');
    }

    /**
     * Update an attendance session name / order / timeframe.
     */
    public function update(
        UpdateAttendanceSessionRequest $request,
        Event $event,
        AttendanceSession $session,
    ): RedirectResponse {
        $this->authorizeSession($request, $event, $session);
        $event->abortIfConcluded();
        $this->abortIfSystemSession($session);

        $validated = $request->validated();

        if (isset($validated['session_date']) && $validated['session_date'] !== $session->effectiveDate()?->format('Y-m-d')
            && ($session->isOpen() || $session->attendances()->exists())) {
            throw ValidationException::withMessages([
                'session_date' => 'The date cannot change while this session is open or after attendance has been recorded. Create a separate session for another day.',
            ]);
        }

        $session->update([
            'name' => $validated['name'],
            'session_date' => $validated['session_date'] ?? $session->session_date,
            'start_time' => array_key_exists('start_time', $validated) ? $validated['start_time'] : $session->start_time,
            'end_time' => array_key_exists('end_time', $validated) ? $validated['end_time'] : $session->end_time,
            'sort_order' => $validated['sort_order'] ?? $session->sort_order,
        ]);

        if (array_key_exists('end_time', $validated)) {
            $session->attendances()->each(function ($attendance) use ($session): void {
                $newStatus = $session->determineAttendanceStatus($attendance->checked_in_at);
                if ($attendance->status !== $newStatus) {
                    $attendance->update(['status' => $newStatus]);
                }
            });
        }

        app(OrganizationContext::class)->stamp($session);

        return back()->with('toast_success', 'Attendance session updated.');
    }

    /**
     * Delete a scheduled/closed session (not while open).
     */
    public function destroy(Request $request, Event $event, AttendanceSession $session): RedirectResponse
    {
        $this->authorizeSession($request, $event, $session);
        $event->abortIfConcluded();
        $this->abortIfSystemSession($session);

        if ($session->isOpen()) {
            return back()->with('toast_error', 'Close the session before deleting it.');
        }

        $session->delete();

        return back()->with('toast_success', 'Attendance session deleted.');
    }

    /**
     * Open a session for scanning (closes any other open session on the event).
     */
    public function open(Request $request, Event $event, AttendanceSession $session): RedirectResponse
    {
        $this->authorizeSession($request, $event, $session);
        $event->abortIfConcluded();
        $this->abortIfSystemSession($session);

        $session->setRelation('event', $event);
        if (($error = $session->availabilityError()) !== null) {
            return back()->with('toast_error', $error['message']);
        }

        if ($session->isOpen()) {
            return back()->with('toast_info', 'This session is already open.');
        }

        DB::transaction(function () use ($event, $session): void {
            $event->attendanceSessions()
                ->where('status', AttendanceSession::STATUS_OPEN)
                ->where('id', '!=', $session->id)
                ->each(function (AttendanceSession $openSession): void {
                    $openSession->update([
                        'status' => AttendanceSession::STATUS_CLOSED,
                        'closed_at' => now(),
                    ]);
                });

            $session->update([
                'status' => AttendanceSession::STATUS_OPEN,
                'opened_at' => now(),
                'closed_at' => null,
            ]);
        });
        app(OrganizationContext::class)->stamp($session->fresh());

        $event->notifyActiveRegistrants(new AttendanceOpenedNotification($session->fresh('event')));

        return back()->with('toast_success', "{$session->name} is now open for attendance.");
    }

    /**
     * Close an open attendance session.
     */
    public function close(Request $request, Event $event, AttendanceSession $session): RedirectResponse
    {
        $this->authorizeSession($request, $event, $session);
        $this->abortIfSystemSession($session);

        if (! $session->isOpen()) {
            return back()->with('toast_info', 'This session is not open.');
        }

        $session->update([
            'status' => AttendanceSession::STATUS_CLOSED,
            'closed_at' => now(),
        ]);
        app(OrganizationContext::class)->stamp($session);

        $event->notifyActiveRegistrants(new AttendanceClosedNotification($session->fresh('event')));

        return back()->with('toast_success', "{$session->name} has been closed.");
    }

    private function authorizeAttendanceEvent(Request $request, Event $event): void
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        abort_unless($event->attendance_required, 403, 'Attendance is not required for this event.');
    }

    private function authorizeSession(Request $request, Event $event, AttendanceSession $session): void
    {
        $this->authorizeAttendanceEvent($request, $event);

        abort_unless($session->event_id === $event->id, 404);
    }

    private function abortIfSystemSession(AttendanceSession $session): void
    {
        abort_if(
            $session->is_system,
            403,
            'System attendance sessions cannot be changed.',
        );
    }
}
