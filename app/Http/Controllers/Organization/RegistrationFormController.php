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
use App\Support\SyncFormQuestions;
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

        $event->load(['sportEvents', 'culturalEvents', 'registrationQuestions', 'registrationSections'])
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

        $validated = $request->validated();

        DB::transaction(function () use ($event, $validated): void {
            app(SyncFormQuestions::class)->sync($event->registrationQuestions(), $event->registrationSections(), $validated);
        });

        app(OrganizationContext::class)->stamp($event);

        return back()->with('toast_success', 'Registration form saved.');
    }
}
