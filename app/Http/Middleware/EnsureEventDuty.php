<?php

namespace App\Http\Middleware;

use App\Models\Event;
use App\Support\EventCollaboration;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class EnsureEventDuty
{
    /** @param Closure(Request): Response $next */
    public function handle(Request $request, Closure $next): Response
    {
        $event = $request->route('event');
        $duty = EventCollaboration::forRoute($request->route()?->getName());
        if ($event instanceof Event && $duty !== null) {
            Gate::forUser(app(OrganizationContext::class)->organization())->authorize('view', $event);
            if (in_array($request->route()->getName(), ['organization.sports.edit', 'organization.sports.update'], true)) {
                abort_unless(EventCollaboration::allows($event, OfficerDuties::EVENTS) || (! $event->hasConcluded() && EventCollaboration::allows($event, OfficerDuties::SPORTS)), 403, 'You are not assigned to edit this competition.');
            } else {
                EventCollaboration::authorize($event, $duty);
            }
        }

        return $next($request);
    }
}
