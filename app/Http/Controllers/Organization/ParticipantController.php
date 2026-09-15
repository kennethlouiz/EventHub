<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\ParticipantResource;
use App\Http\Resources\StudentResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\Student;
use App\Notifications\PaymentUpdatedNotification;
use App\Support\Departments;
use App\Support\OrganizationContext;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ParticipantController extends Controller
{
    /**
     * Show participants for one of the organization's events.
     */
    public function index(Request $request): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        $events = Event::query()
            ->accessibleTo($organization)
            ->withCount(['registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted'])])
            ->orderBy('start_datetime', 'desc')
            ->get();

        $selectedEvent = $this->resolveSelectedEvent($events, $request->integer('event'));
        $department = $organization->department;
        $departmentCode = Departments::resolveCode($department);
        $organizationStudents = Student::query()
            ->where(function ($query) use ($department, $departmentCode) {
                $query->where('department', $department);

                if ($departmentCode !== null) {
                    $query
                        ->orWhere('department', $departmentCode)
                        ->orWhere('department', 'like', '%('.$departmentCode.')');
                }
            })
            ->orderBy('name')
            ->get();

        $participants = collect();

        if ($selectedEvent !== null) {
            $participants = $this->participantsForEvent($selectedEvent);
        }

        return Inertia::render('organization/participants', [
            'events' => EventResource::collection($events),
            'organizationDepartment' => $organization->department,
            'organizationStudents' => StudentResource::collection($organizationStudents),
            'selectedEventId' => $selectedEvent?->id,
            'participants' => ParticipantResource::collection($participants),
        ]);
    }

    /**
     * Show participants for a specific event inside the event workspace.
     */
    public function showForEvent(Request $request, Event $event): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('view', $event);

        $event->load(['sportEvents', 'culturalEvents'])
            ->loadCount(['registrations', 'attendances']);

        return Inertia::render('organization/events/participants', [
            'event' => new EventResource($event),
            'participants' => ParticipantResource::collection($this->participantsForEvent($event)),
        ]);
    }

    /**
     * Mark or undo fee payment for a participant registration.
     */
    public function updatePayment(Request $request, Event $event, EventRegistration $registration): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        if ($registration->event_id !== $event->id) {
            abort(404);
        }

        $event->abortIfConcluded();

        if ($event->fee === null || (float) $event->fee <= 0) {
            return back()->with('toast_error', 'This event does not have a registration fee.');
        }

        if (! in_array($registration->status, ['registered', 'waitlisted'], true)) {
            return back()->with('toast_error', 'Payment can only be updated for active registrations.');
        }

        $validated = $request->validate([
            'payment_status' => 'nullable|string|in:paid,waived,unpaid,toggle',
            'payment_remarks' => 'nullable|string|max:255',
        ]);

        $status = $validated['payment_status'] ?? 'toggle';
        $remarks = $validated['payment_remarks'] ?? null;
        $studentName = $registration->student()->value('name') ?? 'Student';

        if ($status === 'waived') {
            $registration->update([
                'fee_paid_at' => null,
                'payment_status' => 'waived',
                'payment_remarks' => $remarks ?? 'Fee Waived / Exempted',
            ]);
            app(OrganizationContext::class)->stamp($registration);
            $this->notifyPaymentUpdate($registration);

            return back()->with('toast_success', 'Fee marked as waived for '.$studentName.'.');
        }

        if ($status === 'paid') {
            $registration->update([
                'fee_paid_at' => now(),
                'payment_status' => 'paid',
                'payment_remarks' => $remarks,
            ]);
            app(OrganizationContext::class)->stamp($registration);
            $this->notifyPaymentUpdate($registration);

            return back()->with('toast_success', 'Payment confirmed for '.$studentName.'.');
        }

        if ($status === 'unpaid') {
            $registration->update([
                'fee_paid_at' => null,
                'payment_status' => 'unpaid',
                'payment_remarks' => null,
            ]);
            app(OrganizationContext::class)->stamp($registration);

            return back()->with('toast_success', 'Payment status cleared for '.$studentName.'.');
        }

        // Toggle behavior for backward compatibility
        if ($registration->fee_paid_at !== null || $registration->payment_status === 'paid' || $registration->payment_status === 'waived') {
            $registration->update([
                'fee_paid_at' => null,
                'payment_status' => 'unpaid',
                'payment_remarks' => null,
            ]);
            app(OrganizationContext::class)->stamp($registration);

            return back()->with('toast_success', 'Payment status cleared for '.$studentName.'.');
        }

        $registration->update([
            'fee_paid_at' => now(),
            'payment_status' => 'paid',
            'payment_remarks' => $remarks,
        ]);
        app(OrganizationContext::class)->stamp($registration);
        $this->notifyPaymentUpdate($registration);

        return back()->with('toast_success', 'Payment confirmed for '.$studentName.'.');
    }

    /**
     * @return Collection<int, EventRegistration>
     */
    private function participantsForEvent(Event $event): Collection
    {
        $attendances = $event->attendances()
            ->with('session')
            ->orderByDesc('checked_in_at')
            ->get()
            ->unique('student_id')
            ->keyBy('student_id');

        return $event->registrations()
            ->whereHas('student')
            ->with(['student', 'answers.question'])
            ->orderByDesc('registered_at')
            ->get()
            ->filter(fn (EventRegistration $r) => $r->student !== null)
            ->each(function (EventRegistration $registration) use ($attendances, $event): void {
                $registration->setRelation('event', $event);

                if ($event->hasFee() && $registration->student !== null) {
                    $isExempt = $event->isStudentFeeExempt($registration->student);
                    if ($isExempt && $registration->payment_status !== 'paid' && $registration->payment_status !== 'waived') {
                        $registration->payment_status = 'waived';
                        $registration->payment_remarks = $registration->payment_remarks ?: 'Fee Exempted (Department/Program Exemption)';
                        $registration->saveQuietly();
                    } elseif (! $isExempt && $registration->payment_status === 'waived' && $registration->payment_remarks === 'Fee Exempted (Department/Program Exemption)') {
                        $registration->payment_status = 'unpaid';
                        $registration->payment_remarks = null;
                        $registration->saveQuietly();
                    }
                }

                $attendance = $attendances->get($registration->student_id);
                $registration->latest_attendance = $attendance;
                $registration->has_attended = $attendance !== null;
                $registration->last_activity_at = collect([
                    $registration->updated_at,
                    $attendance?->checked_in_at,
                ])->filter()->max();
            })
            ->values();
    }

    private function notifyPaymentUpdate(EventRegistration $registration): void
    {
        $registration->loadMissing(['student', 'event']);

        if ($registration->student === null) {
            return;
        }

        $registration->student->notify(new PaymentUpdatedNotification($registration));
    }

    /**
     * Resolve which event to display participants for.
     *
     * @param  Collection<int, Event>  $events
     */
    private function resolveSelectedEvent($events, ?int $requestedId): ?Event
    {
        if ($requestedId !== null) {
            $match = $events->firstWhere('id', $requestedId);

            if ($match !== null) {
                return $match;
            }
        }

        return $events->first();
    }
}
