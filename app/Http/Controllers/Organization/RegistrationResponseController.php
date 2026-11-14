<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\FormSectionResource;
use App\Http\Resources\RegistrationQuestionResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\RegistrationAnswer;
use App\Models\RegistrationQuestion;
use App\Support\CourseCatalog;
use App\Support\OrganizationContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RegistrationResponseController extends Controller
{
    /**
     * Display registration responses for an event (as a whole and per individual).
     */
    public function show(Request $request, Event $event): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('view', $event);

        $event->load(['sportEvents', 'culturalEvents', 'registrationSections', 'registrationQuestions.section'])
            ->loadCount(['registrations', 'attendances']);

        $questions = $event->registrationQuestions()
            ->with('section')
            ->orderBy('order')
            ->get();

        $sections = $event->registrationSections()
            ->orderBy('order')
            ->get();

        $registrations = $event->registrations()
            ->whereIn('status', ['registered', 'waitlisted'])
            ->with([
                'student',
                'answers.question',
            ])
            ->latest('registered_at')
            ->get();

        $aggregates = $this->buildQuestionAggregates($questions, $registrations);
        $responses = $this->buildIndividualResponses($questions, $registrations);

        return Inertia::render('organization/events/registration-responses', [
            'event' => new EventResource($event),
            'questions' => RegistrationQuestionResource::collection($questions),
            'sections' => FormSectionResource::collection($sections),
            'aggregates' => $aggregates,
            'responses' => $responses,
            'stats' => [
                'total_registrations' => $registrations->count(),
                'total_questions' => $questions->count(),
                'total_sections' => $sections->count(),
            ],
        ]);
    }

    /**
     * Download all registration responses as a CSV spreadsheet.
     */
    public function export(Request $request, Event $event): StreamedResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('view', $event);

        $questions = $event->registrationQuestions()
            ->with('section')
            ->orderBy('order')
            ->get();

        $registrations = $event->registrations()
            ->whereIn('status', ['registered', 'waitlisted'])
            ->with([
                'student',
                'answers.question',
            ])
            ->latest('registered_at')
            ->get();

        $filename = Str::slug($event->title).'-registration-responses.csv';

        return response()->streamDownload(function () use ($questions, $registrations, $event): void {
            $handle = fopen('php://output', 'w');

            if ($handle === false) {
                return;
            }

            // UTF-8 BOM for Excel compatibility
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));

            $headers = [
                'Registration ID',
                'Registered At',
                'Status',
                'Student Number',
                'Full Name',
                'Email',
                'Department',
                'Course',
                'Year Level',
                'Section',
            ];

            if ($event->hasFee()) {
                $headers[] = 'Payment Status';
            }

            foreach ($questions as $question) {
                $sectionPrefix = $question->section ? "[{$question->section->title}] " : '';
                $headers[] = $sectionPrefix.$question->question_text;
            }

            fputcsv($handle, $headers);

            foreach ($registrations as $registration) {
                $student = $registration->student;
                $resolvedCourse = CourseCatalog::resolve($student?->course);
                $courseDisplay = $resolvedCourse['code'] ?? ($student?->course ?? '');

                $row = [
                    $registration->id,
                    optional($registration->registered_at)?->toDateTimeString() ?? '',
                    ucfirst((string) $registration->status),
                    $student?->student_number ?? '',
                    $student?->name ?? '',
                    $student?->email ?? '',
                    $student?->department ?? '',
                    $courseDisplay,
                    $student?->year_level ? "Year {$student->year_level}" : '',
                    $student?->section ?? '',
                ];

                if ($event->hasFee()) {
                    $row[] = ucfirst((string) ($registration->payment_status ?? 'unpaid'));
                }

                $answersByQuestion = $registration->answers->keyBy('registration_question_id');

                foreach ($questions as $question) {
                    $answer = $answersByQuestion->get($question->id);
                    $row[] = $answer?->answer_text ?? '';
                }

                fputcsv($handle, $row);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }

    /**
     * Download all active registration responses with their exact answers.
     */
    public function exportPdf(Request $request, Event $event): HttpResponse
    {
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('view', $event);

        $event->loadMissing('organization:id,name');
        $questions = $event->registrationQuestions()->with('section')->orderBy('order')->get();
        $sections = $event->registrationSections()->orderBy('order')->get();
        $registrations = $event->registrations()
            ->whereIn('status', ['registered', 'waitlisted'])
            ->with(['student', 'answers.question'])
            ->latest('registered_at')->get();
        $groups = collect([['id' => null, 'title' => null, 'description' => null]])
            ->concat($sections->map(fn ($section): array => ['id' => $section->id, 'title' => $section->title, 'description' => $section->description]))
            ->map(fn (array $section): array => [
                ...$section,
                'questions' => $questions->where('section_id', $section['id'])->values(),
            ])->filter(fn (array $section): bool => $section['questions']->isNotEmpty())->values();

        $pdf = Pdf::loadView('reports.registration-responses', [
            'event' => $event,
            'groups' => $groups,
            'questionsCount' => $questions->count(),
            'responses' => $this->buildIndividualResponses($questions, $registrations),
            'generatedAt' => now(),
        ])->setPaper('a4', 'portrait');
        $pdf->render();
        $pdf->getDomPDF()->getCanvas()->page_text(455, 815, 'Page {PAGE_NUM} of {PAGE_COUNT}', $pdf->getDomPDF()->getFontMetrics()->getFont('DejaVu Sans'), 8);

        return $pdf->download(Str::slug($event->title).'-registration-responses.pdf');
    }

    /**
     * Compute aggregated question statistics across all registrations.
     *
     * @param  Collection<int, RegistrationQuestion>  $questions
     * @param  Collection<int, EventRegistration>  $registrations
     * @return list<array{
     *     question_id: int,
     *     question_text: string,
     *     type: string,
     *     section_id: int|null,
     *     section_title: string|null,
     *     is_required: bool,
     *     order: int,
     *     total_answers: int,
     *     options: list<string>,
     *     option_counts: array<string, int>,
     *     text_answers: list<array{
     *         answer_text: string,
     *         student_name: string,
     *         student_number: string,
     *         department: string|null,
     *         submitted_at: string|null
     *     }>
     * }>
     */
    private function buildQuestionAggregates($questions, $registrations): array
    {
        return $questions->map(function (RegistrationQuestion $question) use ($registrations) {
            $configuredOptions = is_array($question->options) ? array_values($question->options) : [];
            $optionCounts = [];

            if ($question->hasOptions()) {
                foreach ($configuredOptions as $opt) {
                    $optionCounts[(string) $opt] = 0;
                }
                if ($question->allows_other) {
                    $optionCounts['Other'] ??= 0;
                }
            }

            $textAnswers = [];
            $totalAnswers = 0;

            foreach ($registrations as $reg) {
                /** @var RegistrationAnswer|null $ans */
                $ans = $reg->answers->firstWhere('registration_question_id', $question->id);

                if ($ans === null || $ans->answer_text === null || trim((string) $ans->answer_text) === '') {
                    continue;
                }

                $answerText = trim((string) $ans->answer_text);
                $totalAnswers++;

                if ($question->hasOptions()) {
                    foreach ($ans->selectedOptions($question) as $selected) {
                        $optionCounts[$selected] = ($optionCounts[$selected] ?? 0) + 1;
                    }
                    if ($ans->other_text !== null) {
                        $optionCounts['Other'] = ($optionCounts['Other'] ?? 0) + 1;
                    }
                }
                if ($question->type === RegistrationQuestion::TYPE_TEXT || $ans->other_text !== null) {
                    $textAnswers[] = [
                        'answer_text' => $ans->other_text ?? $answerText,
                        'student_name' => $reg->student?->name ?? 'Student',
                        'student_number' => $reg->student?->student_number ?? '—',
                        'department' => $reg->student?->department,
                        'submitted_at' => optional($reg->registered_at)?->toIso8601String(),
                    ];
                }
            }

            return [
                'question_id' => $question->id,
                'question_text' => $question->question_text,
                'type' => $question->type,
                'section_id' => $question->section_id,
                'section_title' => $question->section?->title,
                'is_required' => (bool) $question->is_required,
                'order' => (int) $question->order,
                'total_answers' => $totalAnswers,
                'options' => $configuredOptions,
                'option_counts' => $optionCounts,
                'text_answers' => $textAnswers,
            ];
        })->values()->all();
    }

    /**
     * Format individual student responses and their answers.
     *
     * @param  Collection<int, RegistrationQuestion>  $questions
     * @param  Collection<int, EventRegistration>  $registrations
     * @return list<array{
     *     id: int,
     *     registered_at: string|null,
     *     status: string,
     *     payment_status: string|null,
     *     is_fee_paid: bool,
     *     student: array{
     *         id: int|null,
     *         name: string|null,
     *         student_number: string|null,
     *         email: string|null,
     *         department: string|null,
     *         course: string|null,
     *         course_name: string|null,
     *         year_level: string|int|null,
     *         section: string|null,
     *         avatar: string|null
     *     },
     *     answers: list<array{
     *         question_id: int,
     *         question_text: string,
     *         type: string,
     *         section_id: int|null,
     *         section_title: string|null,
     *         answer_text: string|null,
     *         selected_options: list<string>
     *     }>
     * }>
     */
    private function buildIndividualResponses($questions, $registrations): array
    {
        return $registrations->map(function (EventRegistration $reg) use ($questions) {
            $student = $reg->student;
            $resolvedCourse = CourseCatalog::resolve($student?->course);
            $answersByQuestion = $reg->answers->keyBy('registration_question_id');

            $mappedAnswers = $questions->map(function (RegistrationQuestion $question) use ($answersByQuestion) {
                /** @var RegistrationAnswer|null $ans */
                $ans = $answersByQuestion->get($question->id);
                $rawText = $ans?->answer_text;

                $selectedOptions = $ans?->selectedOptions($question) ?? [];
                if ($ans?->other_text !== null) {
                    $selectedOptions[] = 'Other: '.$ans->other_text;
                }

                return [
                    'question_id' => $question->id,
                    'question_text' => $question->question_text,
                    'type' => $question->type,
                    'section_id' => $question->section_id,
                    'section_title' => $question->section?->title,
                    'answer_text' => $rawText,
                    'selected_options' => $selectedOptions,
                    'other_text' => $ans?->other_text,
                ];
            })->values()->all();

            $isFeePaid = $reg->fee_paid_at !== null || $reg->payment_status === 'paid';

            return [
                'id' => $reg->id,
                'registered_at' => optional($reg->registered_at)?->toIso8601String(),
                'status' => (string) $reg->status,
                'payment_status' => $reg->payment_status,
                'is_fee_paid' => $isFeePaid,
                'student' => [
                    'id' => $student?->id,
                    'name' => $student?->name,
                    'student_number' => $student?->student_number,
                    'email' => $student?->email,
                    'department' => $student?->department,
                    'course' => $resolvedCourse['code'] ?? ($student?->course ?? null),
                    'course_name' => $resolvedCourse['name'] ?? null,
                    'year_level' => $student?->year_level,
                    'section' => $student?->section,
                    'avatar' => $student?->avatar,
                ],
                'answers' => $mappedAnswers,
            ];
        })->values()->all();
    }
}
