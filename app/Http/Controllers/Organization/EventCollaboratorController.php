<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\UpdateEventCollaboratorsRequest;
use App\Models\Event;
use App\Support\EventCollaboration;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;

class EventCollaboratorController extends Controller
{
    public function update(UpdateEventCollaboratorsRequest $request, Event $event): RedirectResponse
    {
        DB::transaction(function () use ($request, $event): void {
            EventCollaboration::sync($event, $request->validated());
            app(OrganizationContext::class)->stamp($event);
        });

        return back()->with('toast_success', 'Collaborating organizations and event duties updated.');
    }
}
