<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\UpdateEvaluationStatusRequest;
use App\Http\Resources\EventResource;
use App\Models\EvaluationAnswer;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\Event;
use App\Models\Organization;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EvaluationController extends Controller
{
    /**
     * List completed events with evaluation summary for the organization.
     */
    public function index(Request $request): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Event::syncLifecycleStatuses();

        $events = Event::query()
            ->accessibleForDuty($organization, OfficerDuties::EVALUATIONS)
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->with(['evaluationForm' => fn ($query) => $query->withCount('responses')->with('questions')])
            ->orderByDesc('start_datetime')
            ->get()
            ->map(function (Event $event) {
                $form = $event->evaluationForm;
                $avgRating = null;

                if ($form !== null) {
                    $avgRating = EvaluationAnswer::query()
                        ->whereHas('response', fn ($query) => $query->where('evaluation_form_id', $form->id))
                        ->whereNotNull('answer_rating')
                        ->avg('answer_rating');
                }

                return [
                    'id' => $event->id,
                    'title' => $event->title,
                    'status' => $event->status,
                    'schedule_mode' => $event->schedule_mode,
                    'schedule_days' => $event->scheduleDaysPayload(),
                    'start_datetime' => optional($event->start_datetime)->toIso8601String(),
                    'end_datetime' => optional($event->end_datetime)->toIso8601String(),
                    'category' => $event->category,
                    'competition_kind' => $event->competition_kind,
                    'venue' => $event->venue,
                    'has_form' => $form !== null,
                    'is_active' => (bool) ($form?->is_active ?? false),
                    'questions_count' => $form?->questions->count() ?? 0,
                    'responses_count' => (int) ($form?->responses_count ?? 0),
                    'average_rating' => $avgRating !== null ? round((float) $avgRating, 1) : null,
                    'has_concluded' => $event->hasConcluded(),
                ];
            })
            ->values()
            ->all();

        $selectedEventId = $request->has('event') && $request->integer('event')
            ? $request->integer('event')
            : null;
        $selected = null;

        if ($selectedEventId) {
            $event = Event::query()
                ->accessibleForDuty($organization, OfficerDuties::EVALUATIONS)
                ->whereIn('status', ['published', 'ongoing', 'completed'])
                ->with([
                    'evaluationForm.questions',
                    'evaluationForm.sections',
                    'evaluationForm.responses' => fn ($query) => $query
                        ->with(['student:id,name,student_number,department', 'answers'])
                        ->latest('submitted_at'),
                ])
                ->findOrFail($selectedEventId);

            Gate::forUser($organization)->authorize('view', $event);

            $selected = $this->evaluationDetails($event);
        }

        return Inertia::render('organization/evaluations', [
            'events' => $events,
            'selectedEventId' => $selectedEventId,
            'selected' => $selected,
        ]);
    }

    public function showForEvent(Request $request, Event $event): Response
    {
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('view', $event);
        Event::syncLifecycleStatuses();
        $event->refresh();
        abort_unless($event->canManageEvaluationForm(), 403, 'Evaluations can only be managed for published, ongoing, or completed events.');
        $event->load(['organization', 'collaborators', 'sportEvents', 'culturalEvents'])->loadCount(['registrations', 'attendances']);
        $selected = $this->evaluationDetails($event);
        $average = $event->evaluationForm?->responses->flatMap->answers->whereNotNull('answer_rating')->avg('answer_rating');

        return Inertia::render('organization/events/evaluation-responses', [
            'event' => new EventResource($event),
            'selected' => $selected,
            'averageRating' => $average === null ? null : round((float) $average, 1),
        ]);
    }

    /** @return array<string, mixed> */
    private function evaluationDetails(Event $event): array
    {
        $event->loadMissing([
            'evaluationForm.questions', 'evaluationForm.sections',
            'evaluationForm.responses' => fn ($query) => $query->with(['student:id,name,student_number,department', 'answers'])->latest('submitted_at'),
        ]);
        $form = $event->evaluationForm;

        return [
            'id' => $event->id,
            'title' => $event->title,
            'status' => $event->status,
            'schedule_mode' => $event->schedule_mode,
            'schedule_days' => $event->scheduleDaysPayload(),
            'start_datetime' => optional($event->start_datetime)->toIso8601String(),
            'end_datetime' => optional($event->end_datetime)->toIso8601String(),
            'category' => $event->category,
            'venue' => $event->venue,
            'has_concluded' => $event->hasConcluded(),
            'form' => $form === null ? null : [
                'id' => $form->id,
                'title' => $form->title,
                'description' => $form->description,
                'is_active' => (bool) $form->is_active,
                'questions' => $form->questions->map(fn (EvaluationQuestion $question) => [
                    'id' => $question->id,
                    'question_text' => $question->question_text,
                    'type' => $question->type,
                    'options' => $question->options ?? [],
                    'is_required' => (bool) $question->is_required,
                    'order' => (int) $question->order,
                    'section_id' => $question->section_id,
                    'section_title' => $form->sections->firstWhere('id', $question->section_id)?->title,
                ])->values()->all(),
                'aggregates' => $this->questionAggregates($form),
                'responses' => $form->responses->map(fn ($response) => [
                    'id' => $response->id,
                    'submitted_at' => optional($response->submitted_at)->toIso8601String(),
                    'student' => [
                        'id' => $response->student?->id,
                        'name' => $response->student?->name,
                        'student_number' => $response->student?->student_number,
                        'department' => $response->student?->department,
                    ],
                    'answers' => $response->answers->map(fn (EvaluationAnswer $answer) => [
                        'question_id' => $answer->evaluation_question_id,
                        'answer_text' => $answer->answer_text,
                        'answer_rating' => $answer->answer_rating,
                    ])->values()->all(),
                ])->values()->all(),
            ],
        ];
    }

    /**
     * Download evaluation responses as a CSV spreadsheet.
     */
    public function download(Request $request, Event $event): StreamedResponse
    {
        $form = $this->exportForm($event);

        if ($request->boolean('summary')) {
            $aggregates = $this->questionAggregates($form);

            return response()->streamDownload(function () use ($aggregates): void {
                $handle = fopen('php://output', 'w');
                if ($handle === false) {
                    return;
                }
                fputcsv($handle, ['Section', 'Indicator', '5', '4', '3', '2', '1', 'Answered', 'Unanswered', 'Average', 'Question type', 'Option', 'Option count', 'Written feedback'], ',', '"', '');
                foreach ($aggregates as $aggregate) {
                    $counts = $aggregate['rating_counts'];
                    $row = [
                        $aggregate['section_label'] ?? '', $aggregate['question_text'],
                        ...array_map(fn (int $score): int|string => $aggregate['type'] === EvaluationQuestion::TYPE_RATING ? $counts[$score] : '', [5, 4, 3, 2, 1]),
                        $aggregate['answered_count'], $aggregate['unanswered_count'], $aggregate['average_rating'] ?? '',
                        $aggregate['type'],
                    ];
                    $details = match ($aggregate['type']) {
                        EvaluationQuestion::TYPE_MULTIPLE_CHOICE => collect($aggregate['option_counts'])
                            ->map(fn (int $count, string|int $option): array => [$option, $count, ''])->values()->all(),
                        EvaluationQuestion::TYPE_TEXT => array_map(fn (string $answer): array => ['', '', $answer], $aggregate['text_answers']),
                        default => [],
                    };

                    foreach ($details ?: [['', '', '']] as $detail) {
                        fputcsv($handle, [...$row, ...$detail], ',', '"', '');
                    }
                }
                fclose($handle);
            }, Str::slug($event->title).'-evaluation-summary.csv', ['Content-Type' => 'text/csv']);
        }

        $filename = Str::slug($event->title).'-evaluation-responses.csv';

        return response()->streamDownload(function () use ($form): void {
            $handle = fopen('php://output', 'w');

            if ($handle === false) {
                return;
            }

            $headers = ['Submitted at', 'Name', 'Student number', 'Department'];

            foreach ($form->questions as $question) {
                $headers[] = $question->question_text;
            }

            fputcsv($handle, $headers);

            foreach ($form->responses as $response) {
                $row = [
                    optional($response->submitted_at)?->toDateTimeString() ?? '',
                    $response->student?->name ?? '',
                    $response->student?->student_number ?? '',
                    $response->student?->department ?? '',
                ];

                $answersByQuestion = $response->answers->keyBy('evaluation_question_id');

                foreach ($form->questions as $question) {
                    $answer = $answersByQuestion->get($question->id);

                    if ($answer === null) {
                        $row[] = '';

                        continue;
                    }

                    $row[] = $answer->answer_rating !== null
                        ? (string) $answer->answer_rating
                        : ($answer->answer_text ?? '');
                }

                fputcsv($handle, $row);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

    private function exportForm(Event $event): EvaluationForm
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('view', $event);

        abort_unless(
            $event->status === 'completed' || $event->evaluationForm?->responses()->exists(),
            404,
        );

        $form = $event->evaluationForm()
            ->with([
                'questions',
                'sections',
                'responses' => fn ($query) => $query
                    ->with(['student:id,name,student_number,department', 'answers'])
                    ->latest('submitted_at'),
            ])
            ->first();

        abort_if($form === null, 404, 'No evaluation form for this event.');

        return $form;
    }

    public function downloadPdf(Request $request, Event $event): HttpResponse
    {
        $form = $this->exportForm($event);
        $individual = $request->boolean('individual');
        $reportType = $individual ? 'responses' : 'summary';
        $event->loadMissing('organization:id,name');
        $aggregates = collect($this->questionAggregates($form));
        $groups = collect([['id' => null, 'title' => null]])
            ->concat($form->sections->map(fn ($section): array => ['id' => $section->id, 'title' => $section->title]))
            ->map(fn (array $section): array => [
                ...$section,
                'questions' => $aggregates->where('section_id', $section['id'])->values()->all(),
            ])->filter(fn (array $section): bool => $section['questions'] !== [])->values();

        $pdf = Pdf::loadView('reports.evaluation-'.$reportType, [
            'event' => $event, 'form' => $form, 'groups' => $groups,
            'responsesCount' => $form->responses->count(), 'generatedAt' => now(),
            'reportTitle' => $individual ? 'Individual evaluation responses' : 'Evaluation summary',
        ])->setPaper('a4', 'portrait');
        $pdf->render();
        $pdf->getDomPDF()->getCanvas()->page_text(455, 815, 'Page {PAGE_NUM} of {PAGE_COUNT}', $pdf->getDomPDF()->getFontMetrics()->getFont('DejaVu Sans'), 8);

        return $pdf->download(Str::slug($event->title).'-evaluation-'.$reportType.'.pdf');
    }

    /**
     * Toggle whether the evaluation is accepting responses.
     */
    public function updateStatus(UpdateEvaluationStatusRequest $request, Event $event): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        abort_unless(
            $event->canManageEvaluationForm(),
            403,
            'Evaluations can only be managed for published, ongoing, or completed events.',
        );

        $form = EvaluationForm::query()->where('event_id', $event->id)->first();

        abort_if($form === null, 404, 'No evaluation form for this event.');

        $wasActive = $form->is_active;
        $form->update([
            'is_active' => $request->boolean('is_active'),
        ]);
        app(OrganizationContext::class)->stamp($form);
        $event->notifyWhenEvaluationOpens($form->fresh(), $wasActive);

        $message = $form->is_active
            ? 'Evaluation is now accepting responses.'
            : 'Evaluation is no longer accepting responses.';

        return redirect()
            ->route($request->validated('return_to') === 'event' ? 'organization.events.evaluation-responses' : 'organization.evaluations', ['event' => $event->id])
            ->with('toast_success', $message);
    }

    /**
     * @return list<array{
     *     question_id: int,
     *     section_id: int|null,
     *     section_label: string|null,
     *     question_text: string,
     *     type: string,
     *     average_rating: float|null,
     *     answered_count: int,
     *     unanswered_count: int,
     *     rating_counts: array<int, int>,
     *     option_counts: array<string, int>,
     *     text_answers: list<string>
     * }>
     */
    private function questionAggregates(EvaluationForm $form): array
    {
        $answersByQuestion = $form->responses->flatMap->answers->groupBy('evaluation_question_id');
        $sections = $form->sections->keyBy('id');

        return $form->questions->map(function (EvaluationQuestion $question) use ($form, $answersByQuestion, $sections) {
            $answers = $answersByQuestion->get($question->id, collect());

            $averageRating = null;
            $ratingCounts = [1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0];
            $optionCounts = [];
            $textAnswers = [];

            if ($question->type === EvaluationQuestion::TYPE_RATING) {
                $ratings = $answers->pluck('answer_rating')->filter(fn ($value) => in_array($value, [1, 2, 3, 4, 5], true));
                $averageRating = $ratings->isNotEmpty()
                    ? round((float) $ratings->avg(), 1)
                    : null;

                foreach ($ratings as $rating) {
                    $score = (int) $rating;

                    if (array_key_exists($score, $ratingCounts)) {
                        $ratingCounts[$score]++;
                    }
                }
            }

            if ($question->type === EvaluationQuestion::TYPE_MULTIPLE_CHOICE) {
                foreach ($question->options ?? [] as $option) {
                    $optionCounts[$option] = 0;
                }

                foreach ($answers as $answer) {
                    $text = $answer->answer_text;

                    if ($text === null || $text === '') {
                        continue;
                    }

                    $optionCounts[$text] = ($optionCounts[$text] ?? 0) + 1;
                }
            }

            if ($question->type === EvaluationQuestion::TYPE_TEXT) {
                $textAnswers = $answers
                    ->pluck('answer_text')
                    ->filter(fn ($value) => is_string($value) && trim($value) !== '')
                    ->values()
                    ->all();
            }

            $answeredCount = match ($question->type) {
                EvaluationQuestion::TYPE_RATING => array_sum($ratingCounts),
                EvaluationQuestion::TYPE_MULTIPLE_CHOICE => array_sum($optionCounts),
                EvaluationQuestion::TYPE_TEXT => count($textAnswers),
                default => 0,
            };

            return [
                'question_id' => $question->id,
                'section_id' => $question->section_id,
                'section_label' => $sections->get($question->section_id)?->title,
                'question_text' => $question->question_text,
                'type' => $question->type,
                'average_rating' => $averageRating,
                'answered_count' => $answeredCount,
                'unanswered_count' => max(0, $form->responses->count() - $answeredCount),
                'rating_counts' => $ratingCounts,
                'option_counts' => $optionCounts,
                'text_answers' => $textAnswers,
            ];
        })->values()->all();
    }
}
