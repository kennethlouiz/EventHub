<?php

namespace App\Http\Controllers\Organization;

use App\Events\CompetitionUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\SaveAthleticsResultsRequest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Support\CspcIntramuralsRules;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class AthleticsResultController extends Controller
{
    /**
     * Replace every recorded result of one athletics discipline.
     */
    public function update(SaveAthleticsResultsRequest $request, Event $event, SportEvent $sportEvent): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);

        if ($sportEvent->event_id !== $event->id) {
            abort(404);
        }

        $event->abortIfConcluded();

        $discipline = (string) $request->validated('discipline');

        if ($discipline !== CspcIntramuralsRules::ATHLETICS_PLAYOFF && ! $sportEvent->isDisciplineLocked($discipline)) {
            throw ValidationException::withMessages([
                'roster' => "Lock the {$discipline} roster before recording its results.",
            ]);
        }

        $results = $request->normalizedResults();

        DB::transaction(function () use ($sportEvent, $discipline, $results): void {
            $sportEvent->athleticsResults()->where('discipline', $discipline)->delete();

            foreach ($results as $result) {
                $sportEvent->athleticsResults()->create([...$result, 'discipline' => $discipline]);
            }
        });

        app(OrganizationContext::class)->stamp($event);
        CompetitionUpdated::dispatch($event->id);

        return back()->with(
            'toast_success',
            $results === []
                ? "{$discipline} results cleared."
                : "{$discipline} results saved.",
        );
    }
}
