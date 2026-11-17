<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\ParticipantResource;
use App\Http\Resources\StudentResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Notifications\PaymentUpdatedNotification;
use App\Services\ReceiptService;
use App\Support\CourseCatalog;
use App\Support\Departments;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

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
            ->accessibleForDuty($organization, OfficerDuties::PARTICIPANTS)
            ->withCount(['registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted'])])
            ->orderBy('start_datetime', 'desc')
            ->get();

        $selectedEvent = $this->resolveSelectedEvent($events, $request->integer('event'));
        $organizationStudents = $organization->departmentStudentsQuery()?->orderBy('name')->get() ?? collect();

        $participants = collect();

        if ($selectedEvent !== null) {
            $participants = $this->participantsForEvent($selectedEvent);
        }

        return Inertia::render('organization/participants', [
            'events' => EventResource::collection($events),
            'organizationDepartment' => $organization->department,
            'isInstitutional' => $organization->isInstitutional(),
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
     * Export event participants as CSV or PDF with customizable filters and signature column.
     */
    public function export(Request $request, Event $event): StreamedResponse|SymfonyResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('view', $event);

        $statusFilter = strtolower(trim((string) $request->query('status', 'all')));
        $departmentFilter = trim((string) $request->query('department', ''));
        $courseFilter = trim((string) $request->query('course', ''));
        $yearFilter = trim((string) $request->query('year_level', ''));
        $sectionFilter = trim((string) $request->query('section', ''));
        $classFilter = trim((string) $request->query('class', ''));
        $sortBy = strtolower(trim((string) $request->query('sort', 'class')));
        $searchFilter = trim((string) $request->query('search', ''));
        $includeSignature = ! $request->has('include_signature') || $request->boolean('include_signature');
        $format = strtolower((string) $request->query('format', 'csv'));
        $hasEventFee = $event->hasFee();

        $participants = $this->participantsForEvent($event)
            ->filter(function (EventRegistration $registration) use (
                $statusFilter,
                $departmentFilter,
                $courseFilter,
                $yearFilter,
                $sectionFilter,
                $classFilter,
                $searchFilter,
            ): bool {
                $student = $registration->student;
                $isWaived = $registration->payment_status === 'waived';
                $isPaid = ($registration->fee_paid_at !== null || $registration->payment_status === 'paid') && ! $isWaived;
                $hasAttended = (bool) ($registration->has_attended ?? false);
                $isLate = $hasAttended && ($registration->latest_attendance?->isLate() ?? false);

                if ($statusFilter === 'registered' && $registration->status === 'cancelled') {
                    return false;
                }
                if ($statusFilter === 'attended' && ! $hasAttended) {
                    return false;
                }
                if ($statusFilter === 'late' && ! $isLate) {
                    return false;
                }
                if ($statusFilter === 'paid' && ! $isPaid) {
                    return false;
                }
                if ($statusFilter === 'waived' && ! $isWaived) {
                    return false;
                }
                if ($statusFilter === 'unpaid' && ($isPaid || $isWaived || $registration->status === 'cancelled')) {
                    return false;
                }
                if ($statusFilter === 'cancelled' && $registration->status !== 'cancelled') {
                    return false;
                }

                if ($departmentFilter !== '' && strtolower($departmentFilter) !== 'all') {
                    $studentDept = trim((string) ($student?->department ?? ''));
                    $targetCode = Departments::resolveCode($departmentFilter);
                    $studentCode = Departments::resolveCode($studentDept);

                    $matchesDept = strcasecmp($studentDept, $departmentFilter) === 0
                        || ($targetCode !== null && $studentCode === $targetCode);

                    if (! $matchesDept) {
                        return false;
                    }
                }

                if ($courseFilter !== '' && strtolower($courseFilter) !== 'all') {
                    $rawCourse = trim((string) ($student?->course ?? ''));
                    if ($courseFilter === '__no_course__') {
                        if ($rawCourse !== '') {
                            return false;
                        }
                    } else {
                        $resolvedStudentCourse = CourseCatalog::resolve($rawCourse);
                        $resolvedFilterCourse = CourseCatalog::resolve($courseFilter);
                        $studentCourseCode = $resolvedStudentCourse['code'] ?? $rawCourse;
                        $filterCourseCode = $resolvedFilterCourse['code'] ?? $courseFilter;

                        $matchesCourse = strcasecmp($rawCourse, $courseFilter) === 0
                            || strcasecmp((string) $studentCourseCode, (string) $filterCourseCode) === 0
                            || strcasecmp((string) ($resolvedStudentCourse['name'] ?? ''), $courseFilter) === 0;

                        if (! $matchesCourse) {
                            return false;
                        }
                    }
                }

                if ($yearFilter !== '' && strtolower($yearFilter) !== 'all') {
                    $studentYear = trim((string) ($student?->year_level ?? ''));
                    if (strcasecmp($studentYear, $yearFilter) !== 0) {
                        return false;
                    }
                }

                if ($sectionFilter !== '' && strtolower($sectionFilter) !== 'all') {
                    $studentSection = trim((string) ($student?->section ?? ''));
                    if (strcasecmp($studentSection, $sectionFilter) !== 0) {
                        return false;
                    }
                }

                $participantClass = $this->formatParticipantClass($registration);

                if ($classFilter !== '' && strtolower($classFilter) !== 'all') {
                    if (strcasecmp($participantClass, $classFilter) !== 0) {
                        return false;
                    }
                }

                if ($searchFilter !== '') {
                    $resolvedCourse = CourseCatalog::resolve($student?->course);
                    $haystack = strtolower(implode(' ', [
                        $student?->name ?? '',
                        $student?->student_number ?? '',
                        $student?->email ?? '',
                        $student?->department ?? '',
                        $student?->course ?? '',
                        $resolvedCourse['code'] ?? '',
                        $resolvedCourse['name'] ?? '',
                        $student?->year_level ?? '',
                        $student?->section ?? '',
                        $registration->payment_remarks ?? '',
                        $participantClass,
                    ]));

                    if (! str_contains($haystack, strtolower($searchFilter))) {
                        return false;
                    }
                }

                return true;
            })
            ->sort(function (EventRegistration $a, EventRegistration $b): int {
                $deptCmp = strcasecmp((string) ($a->student?->department ?? ''), (string) ($b->student?->department ?? ''));
                if ($deptCmp !== 0) {
                    return $deptCmp;
                }

                $courseA = CourseCatalog::resolveCode($a->student?->course) ?? ($a->student?->course ?? '');
                $courseB = CourseCatalog::resolveCode($b->student?->course) ?? ($b->student?->course ?? '');
                $courseCmp = strcasecmp((string) $courseA, (string) $courseB);
                if ($courseCmp !== 0) {
                    return $courseCmp;
                }

                $yearCmp = strcasecmp((string) ($a->student?->year_level ?? ''), (string) ($b->student?->year_level ?? ''));
                if ($yearCmp !== 0) {
                    return $yearCmp;
                }

                $secCmp = strcasecmp((string) ($a->student?->section ?? ''), (string) ($b->student?->section ?? ''));
                if ($secCmp !== 0) {
                    return $secCmp;
                }

                return strcasecmp((string) ($a->student?->name ?? ''), (string) ($b->student?->name ?? ''));
            })
            ->values();

        $participants = match ($sortBy) {
            'name_asc' => $participants->sortBy(fn (EventRegistration $r) => strtolower((string) ($r->student?->name ?? '')))->values(),
            'name_desc' => $participants->sortByDesc(fn (EventRegistration $r) => strtolower((string) ($r->student?->name ?? '')))->values(),
            'time_asc' => $participants->sortBy(fn (EventRegistration $r) => $r->latest_attendance?->checked_in_at?->timestamp ?? $r->registered_at?->timestamp ?? 0)->values(),
            'time_desc' => $participants->sortByDesc(fn (EventRegistration $r) => $r->latest_attendance?->checked_in_at?->timestamp ?? $r->registered_at?->timestamp ?? 0)->values(),
            'status' => $participants->sortBy(function (EventRegistration $r): string {
                $attendance = $r->latest_attendance;
                $rank = $attendance === null ? '2_' : ($attendance->isLate() ? '1_' : '0_');

                return $rank.strtolower((string) ($r->student?->name ?? ''));
            })->values(),
            default => $participants,
        };

        $baseFilename = Str::slug($event->title).'-participants-'.now()->format('Y-m-d');

        if ($format === 'pdf') {
            return Pdf::loadView('reports.participants-list', [
                'organization' => $organization,
                'event' => $event,
                'hasEventFee' => $hasEventFee,
                'participants' => $participants->map(function (EventRegistration $registration): array {
                    $student = $registration->student;
                    $course = CourseCatalog::resolve($student?->course);
                    $isWaived = $registration->payment_status === 'waived';
                    $isPaid = ($registration->fee_paid_at !== null || $registration->payment_status === 'paid') && ! $isWaived;
                    $attendance = $registration->latest_attendance ?? null;

                    return [
                        'name' => $student?->name ?? '—',
                        'student_number' => $student?->student_number ?? '—',
                        'email' => $student?->email ?? '—',
                        'department' => $student?->department ?? '—',
                        'course_code' => $course['code'] ?? $student?->course ?? '—',
                        'course_name' => $course['name'] ?? $student?->course ?? '—',
                        'year_level' => $student?->year_level ?? '—',
                        'section' => $student?->section ?? '—',
                        'status' => ucfirst((string) ($registration->status ?? 'registered')),
                        'has_attended' => (bool) ($registration->has_attended ?? false),
                        'attendance_status' => $attendance?->status ?? null,
                        'attendance_status_label' => $attendance ? $attendance->statusLabel() : 'Not Checked In',
                        'checked_in_at' => $attendance?->checked_in_at,
                        'payment_status' => $isWaived ? 'Waived / Exempt' : ($isPaid ? 'Paid' : 'Unpaid'),
                        'payment_remarks' => $registration->payment_remarks,
                    ];
                })->all(),
                'filters' => [
                    'status' => $statusFilter === 'late'
                        ? 'Check-in, Late'
                        : ($statusFilter !== '' && $statusFilter !== 'all' ? ucfirst($statusFilter) : 'All Statuses'),
                    'department' => $departmentFilter !== '' && strtolower($departmentFilter) !== 'all' ? $departmentFilter : 'All Departments',
                    'course' => $courseFilter !== '' && strtolower($courseFilter) !== 'all'
                        ? ($courseFilter === '__no_course__' ? 'No Course' : $courseFilter)
                        : 'All Courses',
                    'year_level' => $yearFilter !== '' && strtolower($yearFilter) !== 'all' ? $yearFilter : 'All Year Levels',
                    'section' => $sectionFilter !== '' && strtolower($sectionFilter) !== 'all' ? $sectionFilter : 'All Sections',
                ],
                'includeSignature' => $includeSignature,
                'generatedAt' => now(),
            ])->download($baseFilename.'.pdf');
        }

        return response()->streamDownload(function () use ($participants, $hasEventFee, $includeSignature): void {
            $handle = fopen('php://output', 'w');

            if ($handle === false) {
                return;
            }

            $headers = [
                'ID',
                'Student Name',
                'Student ID',
                'Email',
                'Department',
                'Course',
                'Year Level',
                'Section',
                'Class (Year & Sec)',
                'Registration Date',
                'Status',
                'Attended',
                'Attendance Checked In',
                ...($hasEventFee ? ['Payment Status', 'Remarks / Exemption', 'Payment Date'] : []),
                ...($includeSignature ? ['Signature'] : []),
            ];

            fputcsv($handle, $headers);

            foreach ($participants as $registration) {
                $student = $registration->student;
                $course = CourseCatalog::resolve($student?->course);
                $courseLabel = $course['code'] ?? $student?->course ?? '';
                $isWaived = $registration->payment_status === 'waived';
                $isPaid = ($registration->fee_paid_at !== null || $registration->payment_status === 'paid') && ! $isWaived;
                $attendance = $registration->latest_attendance ?? null;

                $row = [
                    $registration->id,
                    $student?->name ?? '',
                    $student?->student_number ?? '',
                    $student?->email ?? '',
                    $student?->department ?? '',
                    $courseLabel,
                    $student?->year_level ?? '',
                    $student?->section ?? '',
                    $this->formatParticipantClass($registration),
                    optional($registration->registered_at)->toDateString() ?? '',
                    $registration->status ?? 'registered',
                    $attendance !== null ? $attendance->statusLabel() : 'No',
                    optional($attendance?->checked_in_at)->toDateTimeString() ?? '—',
                    ...($hasEventFee ? [
                        $isWaived ? 'Waived / Exempt' : ($isPaid ? 'Paid' : 'Unpaid'),
                        $registration->payment_remarks ?? '',
                        optional($registration->fee_paid_at)->toDateString() ?? '—',
                    ] : []),
                    ...($includeSignature ? [''] : []),
                ];

                fputcsv($handle, $row);
            }

            fclose($handle);
        }, $baseFilename.'.csv', [
            'Content-Type' => 'text/csv',
        ]);
    }

    private function formatParticipantClass(EventRegistration $registration): string
    {
        $student = $registration->student;
        if ($student === null) {
            return 'Unassigned';
        }

        $course = $student->course ?: ($student->department ?: '');
        $yr = $student->year_level ? (string) $student->year_level : '';
        $sec = $student->section ? (string) $student->section : '';

        if ($course !== '' && $yr !== '') {
            return trim("{$course} {$yr}{$sec}");
        }
        if ($course !== '') {
            return $course;
        }
        if ($yr !== '' || $sec !== '') {
            return trim("Year {$yr}{$sec}");
        }

        return 'Unassigned';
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
                'receipt_snapshot' => null,
            ]);
            app(OrganizationContext::class)->stamp($registration);
            $this->notifyPaymentUpdate($registration);

            return back()->with('toast_success', 'Fee marked as waived for '.$studentName.'.');
        }

        if ($status === 'paid') {
            $alreadyPaid = $registration->fee_paid_at !== null && $registration->payment_status !== 'waived';
            $snapshot = $alreadyPaid ? app(ReceiptService::class)->snapshot($registration)->receipt_snapshot : null;
            $registration->update([
                'fee_paid_at' => $alreadyPaid ? $registration->fee_paid_at : now(),
                'payment_status' => 'paid',
                'payment_remarks' => $remarks,
                'receipt_snapshot' => $snapshot,
            ]);
            app(ReceiptService::class)->snapshot($registration->fresh());
            app(OrganizationContext::class)->stamp($registration);
            $this->notifyPaymentUpdate($registration);

            return back()->with('toast_success', 'Payment confirmed for '.$studentName.'.');
        }

        if ($status === 'unpaid') {
            $registration->update([
                'fee_paid_at' => null,
                'payment_status' => 'unpaid',
                'payment_remarks' => null,
                'receipt_snapshot' => null,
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
                'receipt_snapshot' => null,
            ]);
            app(OrganizationContext::class)->stamp($registration);

            return back()->with('toast_success', 'Payment status cleared for '.$studentName.'.');
        }

        $registration->update([
            'fee_paid_at' => now(),
            'payment_status' => 'paid',
            'payment_remarks' => $remarks,
            'receipt_snapshot' => null,
        ]);
        app(ReceiptService::class)->snapshot($registration->fresh());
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
