<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\UpdateRegistrationFormRequest;
use App\Http\Resources\EventResource;
use App\Http\Resources\RegistrationQuestionResource;
use App\Models\Event;
use App\Models\Organization;
use App\Models\RegistrationQuestion;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class RegistrationFormController extends Controller
{
    /**
     * Show the registration questions editor for an event.
     */
    public function edit(Request $request, Event $event): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        $event->load(['sportEvents', 'culturalEvents', 'registrationQuestions'])
            ->loadCount(['registrations', 'attendances']);

        return Inertia::render('organization/events/registration-form', [
            'event' => new EventResource($event),
            'questions' => RegistrationQuestionResource::collection($event->registrationQuestions),
            'questionTypes' => RegistrationQuestion::TYPES,
        ]);
    }

    /**
     * Sync registration questions for an event.
     */
    public function update(UpdateRegistrationFormRequest $request, Event $event): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        $event->abortIfConcluded();

        $questions = $request->validated('questions');

        DB::transaction(function () use ($event, $questions): void {
            $keptIds = [];

            foreach (array_values($questions) as $index => $questionData) {
                $options = null;

                if (in_array($questionData['type'] ?? null, [
                    RegistrationQuestion::TYPE_MULTIPLE_CHOICE,
                    RegistrationQuestion::TYPE_DROPDOWN,
                    RegistrationQuestion::TYPE_CHECKBOX,
                ], true)) {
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
                    $question = $event->registrationQuestions()
                        ->whereKey($existingId)
                        ->first();

                    if ($question !== null) {
                        $question->update($attributes);
                        $keptIds[] = $question->id;

                        continue;
                    }
                }

                $question = $event->registrationQuestions()->create($attributes);
                $keptIds[] = $question->id;
            }

            $event->registrationQuestions()
                ->when(
                    $keptIds !== [],
                    fn ($query) => $query->whereNotIn('id', $keptIds),
                    fn ($query) => $query,
                )
                ->delete();
        });

        app(OrganizationContext::class)->stamp($event);

        return back()->with('toast_success', 'Registration form saved.');
    }
}
