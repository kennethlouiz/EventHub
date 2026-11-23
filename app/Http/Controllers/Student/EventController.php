<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\CertificateResource;
use App\Http\Resources\EvaluationResponseResource;
use App\Http\Resources\EventResource;
use App\Http\Resources\ReceiptResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Student;
use App\Support\Departments;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class EventController extends Controller
{
    /**
     * Browse published events available to students.
     */
    public function index(Request $request): Response
    {
        $student = $request->user('student');

        Event::syncLifecycleStatuses();

        $registrations = $this->registrationStatuses($student);
        $studentDepartmentCode = Departments::resolveCode($student->department);

        $events = Event::query()
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->with([
                'organization',
                'collaborators',
                'registrationQuestions',
                'sportEvents',
                'culturalEvents',
                'announcements',
            ])
            ->withCount('registrations')
            ->orderBy('start_datetime')
            ->get()
            ->each(function (Event $event) use ($registrations, $student, $studentDepartmentCode) {
                $event->is_registered = $registrations->has($event->id);
                $event->registration_status = $registrations->get($event->id);
                $event->applyStudentRegistrationContext($student);
                $event->browse_group = $this->browseGroup($event, $studentDepartmentCode);
            })
            ->sortBy(fn (Event $event): int => match ($event->browse_group) {
                'department' => 0,
                'institutional' => 1,
                default => 2,
            })
            ->values();

        return Inertia::render('student/events', [
            'events' => EventResource::collection($events),
            'studentDepartment' => $studentDepartmentCode === null
                ? null
                : [
                    'code' => $studentDepartmentCode,
                    'label' => Departments::label($studentDepartmentCode),
                ],
        ]);
    }

    private function browseGroup(Event $event, ?string $studentDepartmentCode): string
    {
        if ($event->organization?->isInstitutional()) {
            return 'institutional';
        }

        $organizationDepartmentCode = Departments::resolveCode($event->organization?->department);

        if ($studentDepartmentCode !== null && $organizationDepartmentCode === $studentDepartmentCode) {
            return 'department';
        }

        return 'other';
    }

    /**
     * Show the student's registered events split into upcoming and history.
     */
    public function myEvents(Request $request): Response
    {
        $student = $request->user('student');

        Event::syncLifecycleStatuses();

        $attendedEventIds = $student->attendances()->pluck('event_id')->unique();
        $evaluatedEventIds = $this->evaluatedEventIds($student);
        $certifiedEventIds = $student->certificates()->pluck('event_id');

        $events = Event::query()
            ->whereHas('registrations', function ($query) use ($student) {
                $query->where('student_id', $student->id)
                    ->whereIn('status', ['registered', 'waitlisted']);
            })
            ->with([
                'organization',
                'collaborators',
                'registrationQuestions',
                'evaluationForm',
                'openAttendanceSession',
                'attendanceSessions' => fn ($query) => $query
                    ->where('is_system', false)
                    ->withExists(['attendances as has_checked_in' => fn ($attendanceQuery) => $attendanceQuery->where('student_id', $student->id)])
                    ->withAggregate(['attendances as student_attendance_status' => fn ($attendanceQuery) => $attendanceQuery->where('student_id', $student->id)], 'status'),
                'announcements',
            ])
            ->withCount('registrations')
            ->orderBy('start_datetime', 'desc')
            ->get()
            ->each(function (Event $event) use ($attendedEventIds, $evaluatedEventIds, $certifiedEventIds) {
                $hasEnded = $event->hasConcluded();
                $attended = $attendedEventIds->contains($event->id);
                $alreadyEvaluated = $evaluatedEventIds->contains($event->id);

                $event->attendanceSessions->each(function ($session) {
                    $session->has_checked_in = (bool) $session->has_checked_in;
                });

                $event->is_registered = true;
                $event->has_attended = $attended;
                $event->is_evaluated = $alreadyEvaluated;
                $event->has_certificate = $certifiedEventIds->contains($event->id);
                $event->has_pending_evaluation = ! $alreadyEvaluated
                    && $event->isOpenForStudentEvaluation()
                    && $event->meetsEvaluationAttendanceRequirement($attended);
                $event->my_status = match (true) {
                    ! $hasEnded => 'upcoming',
                    $attended => 'attended',
                    default => 'missed',
                };
            });

        return Inertia::render('student/my-events', [
            'events' => EventResource::collection($events),
        ]);
    }

    /**
     * View an event from a shared link.
     */
    public function publicShow(Request $request, Event $event): Response
    {
        return $this->show($request, $event);
    }

    public function redirectLegacyShareLink(Event $legacyEvent): RedirectResponse
    {
        return redirect()->route('events.public.show', ['event' => $legacyEvent->share_slug]);
    }

    /**
     * Show the event dashboard for a single visible event.
     */
    public function show(Request $request, Event $event): Response
    {
        /** @var Student|null $student */
        $student = $request->user('student');

        Event::syncLifecycleStatuses();

        if (! auth('admin')->check() && ! auth('organization')->check()) {
            abort_unless(
                in_array($event->status, ['published', 'ongoing', 'completed'], true),
                404,
            );
        }

        /** @var EventRegistration|null $registration */
        $registration = $student ? $event->registrations()
            ->where('student_id', $student->id)
            ->whereIn('status', ['registered', 'waitlisted'])
            ->first() : null;

        $event->load([
            'organization',
            'collaborators',
            'registrationQuestions',
            'registrationSections',
            'sportEvents',
            'culturalEvents',
            'announcements',
        ]);

        if ($registration !== null && $student !== null) {
            $event->load([
                'evaluationForm',
                'attendanceSessions' => fn ($query) => $query
                    ->where('is_system', false)
                    ->withExists(['attendances as has_checked_in' => fn ($attendanceQuery) => $attendanceQuery->where('student_id', $student->id)])
                    ->withAggregate(['attendances as student_attendance_status' => fn ($attendanceQuery) => $attendanceQuery->where('student_id', $student->id)], 'status'),
            ]);
        } elseif (auth('admin')->check() || auth('organization')->check()) {
            $event->load([
                'evaluationForm',
                'attendanceSessions',
            ]);
        }

        $event->loadCount('registrations');

        $event->is_registered = $registration !== null;
        $event->registration_status = $registration?->status;

        if ($student) {
            $event->applyStudentRegistrationContext($student);
        }

        if ($registration !== null && $student !== null) {
            $hasEnded = $event->hasConcluded();
            $attended = $event->attendances()->where('student_id', $student->id)->exists();
            $alreadyEvaluated = $student->evaluationResponses()
                ->whereHas('form', fn ($query) => $query->where('event_id', $event->id))
                ->exists();

            $event->attendanceSessions->each(function ($session) {
                $session->has_checked_in = (bool) $session->has_checked_in;
            });

            $event->has_attended = $attended;
            $event->is_evaluated = $alreadyEvaluated;
            $event->has_pending_evaluation = ! $alreadyEvaluated
                && $event->isOpenForStudentEvaluation()
                && $event->meetsEvaluationAttendanceRequirement($attended);
            $event->my_status = match (true) {
                ! $hasEnded => 'upcoming',
                $attended => 'attended',
                default => 'missed',
            };
        }

        $records = $registration !== null && $student !== null
            ? $this->participationRecords($student, $event, $registration)
            : ['receipt' => null, 'evaluation' => null, 'certificate' => null];

        return Inertia::render('student/events/show', [
            'event' => new EventResource($event),
            ...$records,
        ]);
    }

    /**
     * Receipt, submitted evaluation and certificate the student holds for an event.
     *
     * @return array{receipt: array<string, mixed>|null, evaluation: array<string, mixed>|null, certificate: array<string, mixed>|null}
     */
    private function participationRecords(Student $student, Event $event, EventRegistration $registration): array
    {
        $receipt = null;

        if ($registration->fee_paid_at !== null && (float) $event->fee > 0) {
            $registration->setRelation('event', $event);
            $receipt = (new ReceiptResource($registration))->resolve();
        }

        $evaluation = $student->evaluationResponses()
            ->whereHas('form', fn ($query) => $query->where('event_id', $event->id))
            ->with(['form.event.organization:id,name,department', 'form.questions', 'answers'])
            ->latest('submitted_at')
            ->first();

        $certificate = $student->certificates()
            ->where('event_id', $event->id)
            ->with(['event.organization', 'student:id,name'])
            ->first();

        return [
            'receipt' => $receipt,
            'evaluation' => $evaluation === null
                ? null
                : (new EvaluationResponseResource($evaluation))->resolve(),
            'certificate' => $certificate === null
                ? null
                : (new CertificateResource($certificate))->resolve(),
        ];
    }

    /**
     * Map of the student's active registrations keyed by event id.
     *
     * @return Collection<int, string>
     */
    private function registrationStatuses(Student $student): Collection
    {
        return $student->registrations()
            ->whereIn('status', ['registered', 'waitlisted'])
            ->pluck('status', 'event_id');
    }

    /**
     * Event ids the student has already submitted an evaluation for.
     *
     * @return Collection<int, int>
     */
    private function evaluatedEventIds(Student $student): Collection
    {
        return $student->evaluationResponses()
            ->with('form:id,event_id')
            ->get()
            ->pluck('form.event_id')
            ->filter()
            ->values();
    }
}
