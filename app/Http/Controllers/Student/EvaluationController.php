<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\StoreEvaluationResponseRequest;
use App\Http\Resources\EvaluationFormResource;
use App\Models\Certificate;
use App\Models\EvaluationAnswer;
use App\Models\EvaluationQuestion;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\Student;
use App\Notifications\CertificateIssuedNotification;
use App\Support\PublicStoragePath;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class EvaluationController extends Controller
{
    /**
     * Pending and completed evaluations for the student.
     */
    public function index(Request $request): Response
    {
        /** @var Student $student */
        $student = $request->user('student');

        Event::syncLifecycleStatuses();

        $registeredEventIds = $student->registrations()
            ->whereIn('status', ['registered', 'waitlisted'])
            ->pluck('event_id')
            ->unique();
        $submittedFormIds = $student->evaluationResponses()->pluck('evaluation_form_id');

        $pending = Event::query()
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->where('start_datetime', '<=', now())
            ->whereIn('id', $registeredEventIds)
            ->whereHas('attendances', fn ($query) => $query->where('student_id', $student->id))
            ->whereHas('evaluationForm', fn ($query) => $query
                ->where('is_active', true)
                ->whereNotIn('id', $submittedFormIds))
            ->with(['organization:id,name,department', 'collaborators:id,name', 'evaluationForm.questions'])
            ->orderByDesc('start_datetime')
            ->get()
            ->map(fn (Event $event) => [
                'id' => $event->id,
                'title' => $event->title,
                'organization' => $event->organization?->name,
                'department' => $event->organization?->department,
                'banner_image' => PublicStoragePath::toUrl($event->banner_image),
                'venue' => $event->venue,
                'start_datetime' => optional($event->start_datetime)->toIso8601String(),
                'end_datetime' => optional($event->end_datetime)->toIso8601String(),
                'form' => (new EvaluationFormResource($event->evaluationForm))->resolve(),
            ])
            ->values()
            ->all();

        $completed = $student->evaluationResponses()
            ->with([
                'form.event.organization:id,name,department',
                'form.event.collaborators:id,name',
                'form.questions',
                'answers',
            ])
            ->latest('submitted_at')
            ->get()
            ->map(function (EvaluationResponse $response) {
                $event = $response->form?->event;
                $avgRating = $response->answers
                    ->pluck('answer_rating')
                    ->filter(fn ($value) => $value !== null)
                    ->avg();

                return [
                    'id' => $response->id,
                    'event_id' => $event?->id,
                    'title' => $event?->title,
                    'organization' => $event?->organization?->name,
                    'department' => $event?->organization?->department,
                    'banner_image' => PublicStoragePath::toUrl($event?->banner_image),
                    'venue' => $event?->venue,
                    'submitted_at' => optional($response->submitted_at)->toIso8601String(),
                    'average_rating' => $avgRating !== null ? round((float) $avgRating, 1) : null,
                    'answers' => $response->answers->map(fn (EvaluationAnswer $answer) => [
                        'question_id' => $answer->evaluation_question_id,
                        'question_text' => $response->form?->questions
                            ->firstWhere('id', $answer->evaluation_question_id)
                            ?->question_text,
                        'type' => $response->form?->questions
                            ->firstWhere('id', $answer->evaluation_question_id)
                            ?->type,
                        'answer_text' => $answer->answer_text,
                        'answer_rating' => $answer->answer_rating,
                    ])->values()->all(),
                ];
            })
            ->values()
            ->all();

        return Inertia::render('student/evaluations', [
            'pending' => $pending,
            'completed' => $completed,
        ]);
    }

    /**
     * Submit an evaluation for an event with active evaluation.
     */
    public function store(StoreEvaluationResponseRequest $request, Event $event): RedirectResponse
    {
        /** @var Student $student */
        $student = $request->user('student');

        Event::syncLifecycleStatuses();
        $event->refresh();

        $event->loadMissing(['evaluationForm.questions']);

        abort_unless(
            $event->isOpenForStudentEvaluation(),
            403,
            'This event is not open for evaluation.'
        );

        $form = $event->evaluationForm;

        abort_if($form === null, 403, 'Evaluation is not enabled for this event.');

        $isRegistered = $student->registrations()
            ->where('event_id', $event->id)
            ->whereIn('status', ['registered', 'waitlisted'])
            ->exists();

        abort_unless($isRegistered, 403, 'You must be registered for this event.');

        $hasAttendance = $student->attendances()
            ->where('event_id', $event->id)
            ->exists();

        abort_unless(
            $hasAttendance,
            403,
            'You cannot evaluate this event because you have no recorded attendance.'
        );

        $alreadySubmitted = EvaluationResponse::query()
            ->where('evaluation_form_id', $form->id)
            ->where('student_id', $student->id)
            ->exists();

        abort_if($alreadySubmitted, 403, 'You have already submitted an evaluation for this event.');

        $answersInput = $request->validated('answers');
        $certificate = null;

        DB::transaction(function () use ($form, $student, $answersInput, $event, &$certificate): void {
            $response = EvaluationResponse::query()->create([
                'evaluation_form_id' => $form->id,
                'student_id' => $student->id,
                'submitted_at' => now(),
            ]);

            foreach ($form->questions as $question) {
                $raw = $answersInput[(string) $question->id] ?? $answersInput[$question->id] ?? null;

                if ($raw === null || $raw === '') {
                    continue;
                }

                $answerText = null;
                $answerRating = null;

                if ($question->type === EvaluationQuestion::TYPE_RATING) {
                    $answerRating = (int) $raw;
                } else {
                    $answerText = is_string($raw) ? trim($raw) : (string) $raw;
                }

                EvaluationAnswer::query()->create([
                    'evaluation_response_id' => $response->id,
                    'evaluation_question_id' => $question->id,
                    'answer_text' => $answerText,
                    'answer_rating' => $answerRating,
                ]);
            }

            $certificate = Certificate::issueFor($event, $student);
        });

        if ($certificate?->wasRecentlyCreated) {
            $certificate->loadMissing('event');
            $student->notify(new CertificateIssuedNotification($certificate));
        }

        return redirect()
            ->route('student.evaluations')
            ->with('toast_success', 'Evaluation submitted. Thank you!');
    }
}
