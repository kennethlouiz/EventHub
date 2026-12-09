<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\EventVerificationReview;
use App\Support\EventVerification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Administrator review and private proposal access behind the admin route group.
 *
 * Decisions persist before synchronous notification delivery; mail failure does
 * not imply the decision or its review record was rolled back.
 */
class EventVerificationController extends Controller
{
    /**
     * Older queue links open the pending filter on Campus Events.
     */
    public function index(): RedirectResponse
    {
        return to_route('admin.events', ['verification' => 'pending']);
    }

    /**
     * Review one submitted event and its decision history.
     */
    public function show(Event $event): Response
    {
        $event->load([
            'organization:id,name,acronym',
            'verificationReviews' => fn ($query) => $query->latest(),
        ]);

        return Inertia::render('admin/events/verification-show', [
            'event' => new EventResource($event),
            'reviews' => $event->verificationReviews->map(fn (EventVerificationReview $review): array => [
                'id' => $review->id,
                'action' => $review->action,
                'remarks' => $review->remarks,
                'actor_name' => $review->actor_name,
                'created_at' => $review->created_at?->toIso8601String(),
            ])->values(),
        ]);
    }

    /**
     * Verify, return, or reject a pending submission.
     *
     * Verification checks venue availability, publishes, then derives lifecycle
     * status from the schedule. Return/reject require remarks and restore draft.
     *
     * @throws ValidationException When input, pending state, or venue checks fail.
     */
    public function decide(Request $request, Event $event): RedirectResponse
    {
        $validated = $request->validate([
            'action' => ['required', Rule::in(['verified', 'returned', 'rejected'])],
            'remarks' => ['nullable', 'string', 'max:2000', Rule::requiredIf(in_array($request->input('action'), ['returned', 'rejected'], true))],
        ]);

        if ($event->verification_status !== EventVerification::PENDING) {
            throw ValidationException::withMessages([
                'action' => 'Only events waiting for verification can be decided.',
            ]);
        }

        $admin = $request->user('admin');
        $action = $validated['action'];
        $remarks = $validated['remarks'] ?? null;

        if ($action === 'verified') {
            EventVerification::assertVenueAvailable($event);
            $event->verification_status = EventVerification::VERIFIED;
            $event->status = 'published';
            $event->applyScheduleLifecycleStatus();
            $event->save();
            EventVerification::record($event, 'verified', $remarks, (string) $event->proposal_path, $admin);
            EventVerification::notifyOrganizationOfDecision($event, 'verified', $remarks);

            return back()->with('toast_success', 'Event verified and published.');
        }

        $status = $action === 'returned' ? EventVerification::FOR_REVISION : EventVerification::REJECTED;
        $event->update([
            'verification_status' => $status,
            'status' => 'draft',
        ]);
        EventVerification::record($event, $action, $remarks, (string) $event->proposal_path, $admin);
        EventVerification::notifyOrganizationOfDecision($event, $action, $remarks);

        return back()->with('toast_success', $action === 'returned'
            ? 'Event returned for revision.'
            : 'Event rejected.');
    }

    /**
     * Stream the private proposal PDF, inline for the review preview or as a download.
     */
    public function proposal(Request $request, Event $event): StreamedResponse
    {
        abort_if($event->proposal_path === null, 404);

        if ($request->boolean('inline')) {
            return Storage::disk('private')->response($event->proposal_path, 'saso-proposal.pdf', [
                'Content-Type' => 'application/pdf',
            ], 'inline');
        }

        return Storage::disk('private')->download($event->proposal_path, 'saso-proposal.pdf');
    }
}
