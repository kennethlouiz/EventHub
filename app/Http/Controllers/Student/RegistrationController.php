<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\StoreRegistrationRequest;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use App\Notifications\RegistrationStatusNotification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;

class RegistrationController extends Controller
{
    /**
     * Register the authenticated student for an event.
     *
     * Checks publication, deadline, department/program eligibility and capacity
     * before writing. Registered/waitlisted rows count toward capacity; a
     * previously inactive row can be reused. These preliminary checks are not
     * protected by an event capacity lock.
     *
     * Registration/payment defaults and replacement answers commit together.
     * Notification dispatch follows the transaction and cannot undo that write.
     */
    public function store(StoreRegistrationRequest $request, Event $event): RedirectResponse
    {
        $student = $request->user('student');

        if ($event->hasConcluded() || ! in_array($event->status, ['published', 'ongoing'], true)) {
            return back()->with('toast_error', 'Registration is not open for this event.');
        }

        if (! ($event->accepts_registrations ?? true)) {
            return back()->with('toast_error', 'This event is currently not accepting registrations.');
        }

        if ($event->registration_deadline !== null && $event->registration_deadline->isPast()) {
            return back()->with('toast_error', 'The registration deadline has passed.');
        }

        if (! $event->allowsStudent($student)) {
            return back()->with('toast_error', $event->registrationBlockedReasonFor($student) ?? 'This event is not open to your department.');
        }

        if ($this->isAlreadyRegistered($student, $event)) {
            return back()->with('toast_info', 'You are already registered for this event.');
        }

        if ($this->isFull($event)) {
            return back()->with('toast_error', 'This event has reached full capacity.');
        }

        $answers = $request->normalizedAnswers();

        $registration = DB::transaction(function () use ($event, $student, $answers): EventRegistration {
            $registrationAttributes = [
                'status' => 'registered',
                'registered_at' => now(),
            ];

            if ($event->hasFee()) {
                if ($event->isStudentFeeExempt($student)) {
                    $registrationAttributes['payment_status'] = 'waived';
                    $registrationAttributes['payment_remarks'] = 'Fee Exempted (Department/Program Exemption)';
                } else {
                    $registrationAttributes['payment_status'] = 'unpaid';
                }
            }

            $registration = $event->registrations()->updateOrCreate(
                ['student_id' => $student->id],
                $registrationAttributes,
            );

            $registration->answers()->delete();

            foreach ($answers as $questionId => $answerAttributes) {
                $registration->answers()->create([
                    'registration_question_id' => $questionId,
                    ...$answerAttributes,
                ]);
            }

            return $registration->load('event');
        });

        $student->notify(new RegistrationStatusNotification($registration));

        return back()->with('toast_success', 'You have registered for '.$event->title.'.');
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

        return $event->registrations()
            ->whereIn('status', ['registered', 'waitlisted'])
            ->count() >= $event->max_participants;
    }
}
