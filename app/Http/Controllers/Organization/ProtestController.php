<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Models\CompetitionProtest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportMatch;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ProtestController extends Controller
{
    /**
     * Store a newly filed protest.
     */
    public function store(Request $request, Event $event): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        $validated = $request->validate([
            'sport_event_id' => ['nullable', 'exists:sport_events,id'],
            'cultural_event_id' => ['nullable', 'exists:cultural_events,id'],
            'sport_match_id' => ['nullable', 'exists:sport_matches,id'],
            'game_name' => ['required', 'string', 'max:255'],
            'contested_decision' => ['required', 'string', 'max:255'],
            'reason' => ['required', 'string', 'max:5000'],
            'fee_paid' => ['required', 'boolean'],
        ]);

        $concludedAt = null;
        if (! empty($validated['sport_match_id'])) {
            $match = SportMatch::find($validated['sport_match_id']);
            if ($match && $match->status === SportMatch::STATUS_COMPLETED) {
                $concludedAt = $match->updated_at;
            }
        }

        $protest = new CompetitionProtest([
            'event_id' => $event->id,
            'sport_event_id' => $validated['sport_event_id'] ?? null,
            'cultural_event_id' => $validated['cultural_event_id'] ?? null,
            'sport_match_id' => $validated['sport_match_id'] ?? null,
            'organization_id' => $organization->id,
            'match_concluded_at' => $concludedAt,
            'filed_at' => now(),
            'fee_amount' => CompetitionProtest::FEE_REQUIRED,
            'fee_paid' => (bool) $validated['fee_paid'],
            'game_name' => $validated['game_name'],
            'contested_decision' => $validated['contested_decision'],
            'reason' => $validated['reason'],
            'status' => CompetitionProtest::STATUS_PENDING,
        ]);

        if (! $protest->isWithinDeadline()) {
            return back()->with('toast_error', 'Protests must be submitted within six (6) hours after the conclusion of the match as per Intramurals Guidelines.');
        }

        if (! $protest->fee_paid) {
            return back()->with('toast_error', 'The official protest fee of Php 5,000.00 must be paid before filing.');
        }

        $protest->save();

        return back()->with('toast_success', 'Official protest filed and submitted to the Adjudication Committee.');
    }

    /**
     * Update adjudication status of a protest.
     */
    public function update(Request $request, Event $event, CompetitionProtest $protest): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);

        $validated = $request->validate([
            'status' => ['required', 'in:'.implode(',', CompetitionProtest::STATUSES)],
            'adjudication_notes' => ['nullable', 'string', 'max:5000'],
        ]);

        $protest->update([
            'status' => $validated['status'],
            'adjudication_notes' => $validated['adjudication_notes'] ?? null,
            'adjudicated_by' => $organization->name,
            'adjudicated_at' => now(),
        ]);

        return back()->with('toast_success', "Protest status updated to {$validated['status']}.");
    }
}
