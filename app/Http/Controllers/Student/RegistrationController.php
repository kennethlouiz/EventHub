<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class RegistrationController extends Controller
{
    /**
     * Register the authenticated student for an event.
     */
    public function store(Request $request, Event $event): RedirectResponse
    {
        $student = $request->user('student');

        if ($event->status !== 'published') {
            return back()->with('toast_error', 'Registration is not open for this event.');
        }

        if ($event->registration_deadline !== null && $event->registration_deadline->isPast()) {
            return back()->with('toast_error', 'The registration deadline has passed.');
        }

        if ($this->isAlreadyRegistered($student, $event)) {
            return back()->with('toast_info', 'You are already registered for this event.');
        }

        if ($this->isFull($event)) {
            return back()->with('toast_error', 'This event has reached full capacity.');
        }

        $event->registrations()->updateOrCreate(
            ['student_id' => $student->id],
            ['status' => 'registered', 'registered_at' => now()],
        );

        return back()->with('toast_success', 'You have registered for '.$event->title.'.');
    }

    /**
     * Cancel the authenticated student's registration for an event.
     */
    public function destroy(Request $request, Event $event): RedirectResponse
    {
        $student = $request->user('student');

        /** @var EventRegistration|null $registration */
        $registration = $event->registrations()
            ->where('student_id', $student->id)
            ->first();

        if ($registration === null) {
            return back()->with('toast_info', 'You are not registered for this event.');
        }

        $registration->update(['status' => 'cancelled']);

        return back()->with('toast_success', 'Your registration has been cancelled.');
    }

    private function isAlreadyRegistered(Student $student, Event $event): bool
    {
        return $event->registrations()
            ->where('student_id', $student->id)
            ->whereIn('status', ['registered', 'waitlisted'])
            ->exists();
    }

    private function isFull(Event $event): bool
    {
        if ($event->max_participants === null) {
            return false;
        }

        $activeCount = $event->registrations()
            ->whereIn('status', ['registered', 'waitlisted'])
            ->count();

        return $activeCount >= $event->max_participants;
    }
}
