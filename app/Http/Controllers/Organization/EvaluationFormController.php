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
use App\Support\SyncFormQuestions;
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

        $form->load(['questions', 'sections']);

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
        $wasActive = (bool) EvaluationForm::query()
            ->where('event_id', $event->id)
            ->value('is_active');

        DB::transaction(function () use ($event, $validated): void {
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
                ...array_intersect_key($validated, ['allows_evaluation_without_attendance' => true]),
            ]);

            app(SyncFormQuestions::class)->sync($form->questions(), $form->sections(), $validated);

            app(OrganizationContext::class)->stamp($form);
        });

        $form = EvaluationForm::query()->where('event_id', $event->id)->first();

        if ($form !== null) {
            $event->notifyWhenEvaluationOpens($form, $wasActive);
        }

        return back()->with('toast_success', 'Evaluation form saved.');
    }
}
