<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\UpdateEvaluationFormRequest;
use App\Http\Resources\EvaluationFormResource;
use App\Http\Resources\EventResource;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\Event;
use App\Models\Organization;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class EvaluationFormController extends Controller
{
    /**
     * Show the evaluation form builder for a published, ongoing, or completed event.
     */
    public function edit(Request $request, Event $event): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        abort_unless(
            $event->canManageEvaluationForm(),
            403,
            'Evaluations can only be managed for published, ongoing, or completed events.',
        );

        $event->load(['sportEvents', 'culturalEvents'])
            ->loadCount(['registrations', 'attendances']);

        $form = EvaluationForm::query()->firstOrCreate(
            ['event_id' => $event->id],
            [
                'title' => "{$event->title} Evaluation",
                'description' => null,
                'is_active' => false,
            ],
        );

        $form->load('questions');

        return Inertia::render('organization/events/evaluation-form', [
            'event' => new EventResource($event),
            'form' => new EvaluationFormResource($form),
            'questionTypes' => EvaluationQuestion::TYPES,
        ]);
    }

    /**
     * Sync evaluation form metadata and questions.
     */
    public function update(UpdateEvaluationFormRequest $request, Event $event): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        abort_unless(
            $event->canManageEvaluationForm(),
            403,
            'Evaluations can only be managed for published, ongoing, or completed events.',
        );

        $validated = $request->validated();
        $questions = $validated['questions'];
        $wasActive = (bool) EvaluationForm::query()
            ->where('event_id', $event->id)
            ->value('is_active');

        DB::transaction(function () use ($event, $validated, $questions): void {
            $form = EvaluationForm::query()->firstOrCreate(
                ['event_id' => $event->id],
                [
                    'title' => $validated['title'],
                    'description' => $validated['description'] ?? null,
                    'is_active' => false,
                ],
            );

            $form->update([
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
                'is_active' => (bool) $validated['is_active'],
            ]);

            $keptIds = [];

            foreach (array_values($questions) as $index => $questionData) {
                $options = null;

                if (($questionData['type'] ?? null) === EvaluationQuestion::TYPE_MULTIPLE_CHOICE) {
                    $options = collect($questionData['options'] ?? [])
                        ->map(fn ($option) => is_string($option) ? trim($option) : '')
                        ->filter(fn (string $option) => $option !== '')
                        ->values()
                        ->all();
                }

                $attributes = [
                    'question_text' => $questionData['question_text'],
                    'type' => $questionData['type'],
                    'options' => $options,
                    'is_required' => (bool) $questionData['is_required'],
                    'order' => $index,
                ];

                $existingId = $questionData['id'] ?? null;

                if ($existingId !== null) {
                    $question = $form->questions()->whereKey($existingId)->first();

                    if ($question !== null) {
                        $question->update($attributes);
                        $keptIds[] = $question->id;

                        continue;
                    }
                }

                $question = $form->questions()->create($attributes);
                $keptIds[] = $question->id;
            }

            $form->questions()
                ->when(
                    $keptIds !== [],
                    fn ($query) => $query->whereNotIn('id', $keptIds),
                    fn ($query) => $query,
                )
                ->delete();

            app(OrganizationContext::class)->stamp($form);
        });

        $form = EvaluationForm::query()->where('event_id', $event->id)->first();

        if ($form !== null) {
            $event->notifyWhenEvaluationOpens($form, $wasActive);
        }

        return back()->with('toast_success', 'Evaluation form saved.');
    }
}
