<?php

namespace App\Http\Controllers\Organization;

use App\Events\CompetitionUpdated;
use App\Http\Controllers\Controller;
use App\Models\CompetitionTeam;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportTeam;
use App\Support\DeclaredTeamRosterService;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class CompetitionTeamController extends Controller
{
    /**
     * Add a declared team to the competition.
     */
    public function store(Request $request, Event $event): RedirectResponse
    {
        Gate::forUser($this->organization())->authorize('update', $event);

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('competition_teams', 'name')->where('event_id', $event->id),
            ],
            'code' => ['nullable', 'string', 'max:20'],
            'color' => ['nullable', 'string', 'max:50'],
            'department' => ['nullable', 'string', 'max:50'],
        ]);

        $declaredTeam = $event->competitionTeams()->create($validated);
        app(DeclaredTeamRosterService::class)->provisionDeclaredTeam($declaredTeam);

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', "Declared team '{$validated['name']}' added to competition.");
    }

    /**
     * Remove an unused declared team from the competition.
     */
    public function destroy(Request $request, Event $event, CompetitionTeam $competitionTeam): RedirectResponse
    {
        Gate::forUser($this->organization())->authorize('update', $event);

        if ($competitionTeam->event_id !== $event->id) {
            abort(404);
        }

        $hasRosters = $competitionTeam->sportTeams()
            ->where(function ($query) {
                $query->whereHas('memberships', function ($mQuery) {
                    $mQuery->whereNotNull('student_id')
                        ->orWhere(function ($cQuery) {
                            $cQuery->whereNotNull('name')->whereRaw('UPPER(name) != ?', ['TBD']);
                        });
                })->orWhereHas('matchesAsHome')
                    ->orWhereHas('matchesAsAway');
            })
            ->exists()
            || $competitionTeam->culturalEntries()->exists();

        if ($hasRosters) {
            return back()->with('toast_error', 'Cannot remove team because it already has registered rosters or active matches.');
        }

        // Delete any unpopulated sport team shells and their TBD memberships
        $competitionTeam->sportTeams()->each(function (SportTeam $team) {
            $team->memberships()->delete();
            $team->delete();
        });
        $competitionTeam->delete();

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Declared team removed.');
    }

    private function organization(): Organization
    {
        return app(OrganizationContext::class)->organization();
    }
}
