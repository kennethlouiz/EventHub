<?php

namespace App\Http\Controllers\Organization;

use App\Events\CompetitionUpdated;
use App\Events\LiveSportScoreUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\PublishLiveSportScoreRequest;
use App\Http\Requests\Organization\StoreSportMatchRequest;
use App\Http\Requests\Organization\UpdateSportMatchRequest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Support\LiveSportScore;
use App\Support\OrganizationContext;
use App\Support\SportFixtureGenerator;
use App\Support\SportScoring\SportScoringEngine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class SportMatchController extends Controller
{
    public function publishLiveScore(
        PublishLiveSportScoreRequest $request,
        Event $event,
        SportEvent $sportEvent,
        SportMatch $match,
        LiveSportScore $liveScore,
        SportScoringEngine $engine,
    ): JsonResponse {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureMatchBelongsToSport($sportEvent, $match);
        abort_unless($match->status === SportMatch::STATUS_IN_PROGRESS, 409);

        $validated = $request->validated();
        if ($match->home_team_id !== $validated['expected_home_team_id']
            || $match->away_team_id !== $validated['expected_away_team_id']) {
            throw ValidationException::withMessages(['match' => 'The participants changed. Refresh the match before scoring.']);
        }

        $details = $validated['score_details'] ?? null;
        $summary = $engine->computeSummary($sportEvent->sport_type, $details, $validated['home_score'], $validated['away_score']);
        $homeScore = (int) ($summary['home_score'] ?? $validated['home_score']);
        $awayScore = (int) ($summary['away_score'] ?? $validated['away_score']);
        $score = [
            'home_score' => $homeScore,
            'away_score' => $awayScore,
            'score_details' => $details,
            'score_display' => $engine->formatScore($sportEvent->sport_type, $homeScore, $awayScore, $details),
        ];

        $liveScore->put($match, $score);
        LiveSportScoreUpdated::dispatch($event->id, $match->id, $score);

        return response()->json($score);
    }

    public function store(StoreSportMatchRequest $request, Event $event, SportEvent $sportEvent): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);

        $validated = $request->validated();

        DB::transaction(function () use ($request, $sportEvent, $validated): void {
            $sport = SportEvent::query()->lockForUpdate()->findOrFail($sportEvent->id);
            $request->validateLockedParticipants($sport);

            $match = $sport->matches()->create([
                'home_team_id' => $validated['home_team_id'] ?? null,
                'away_team_id' => $validated['away_team_id'] ?? null,
                'round' => $validated['round'] ?? 1,
                'phase' => $sport->bracket_format === 'round_robin'
                    ? SportMatch::PHASE_ROUND_ROBIN
                    : SportMatch::PHASE_MAIN,
                'scheduled_at' => $validated['scheduled_at'] ?? null,
                'venue' => $validated['venue'] ?? null,
                'status' => $validated['status'] ?? SportMatch::STATUS_SCHEDULED,
                'home_score' => $validated['home_score'] ?? null,
                'away_score' => $validated['away_score'] ?? null,
                'score_details' => $validated['score_details'] ?? null,
            ]);
            app(OrganizationContext::class)->stamp($match);
        });

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Match scheduled.');
    }

    public function update(
        UpdateSportMatchRequest $request,
        Event $event,
        SportEvent $sportEvent,
        SportMatch $match,
        SportFixtureGenerator $generator,
    ): RedirectResponse {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureMatchBelongsToSport($sportEvent, $match);

        $validated = $request->validated();

        DB::transaction(function () use ($event, $match, $sportEvent, $validated, $generator, $request): void {
            $lockedSport = SportEvent::query()->lockForUpdate()->findOrFail($sportEvent->id);
            /** @var SportMatch $lockedMatch */
            $lockedMatch = SportMatch::query()->lockForUpdate()->findOrFail($match->id);
            $request->validateLockedMatch($lockedSport, $lockedMatch);

            $wasCompleted = $lockedMatch->status === SportMatch::STATUS_COMPLETED;
            $previousWinner = $lockedMatch->winnerTeamId();
            $previousLoser = $lockedMatch->loserTeamId();
            $mode = $validated['score_mode'] ?? null;
            $nextStatus = $validated['status'] ?? $lockedMatch->status;
            $nextResultType = $validated['result_type'] ?? $lockedMatch->result_type;
            $startsNow = $nextStatus === SportMatch::STATUS_IN_PROGRESS
                && $lockedMatch->status === SportMatch::STATUS_SCHEDULED;
            $scheduledAt = $lockedMatch->scheduled_at;
            if (array_key_exists('scheduled_at', $validated)) {
                $scheduledAt = $validated['scheduled_at'];
            } elseif ($scheduledAt === null && $startsNow && ! $event->hasConcluded()) {
                $scheduledAt = now();
            }

            $scoreDetails = array_key_exists('score_details', $validated)
                ? $validated['score_details']
                : $lockedMatch->score_details;

            $homeScore = array_key_exists('home_score', $validated)
                ? $validated['home_score']
                : $lockedMatch->home_score;
            $awayScore = array_key_exists('away_score', $validated)
                ? $validated['away_score']
                : $lockedMatch->away_score;

            $engine = app(SportScoringEngine::class);

            if ($mode === SportScoringEngine::ENTRY_DIRECT) {
                $scoreDetails = SportScoringEngine::scoreMetadata($lockedMatch->score_details) + ['entry_mode' => SportScoringEngine::ENTRY_DIRECT];
                $directRules = $engine->directScoreRules($lockedSport, $lockedMatch);

                if ($directRules['series']) {
                    $scoreDetails['target_sets'] = (int) ($validated['series_wins'] ?? $directRules['target']);
                }
            } elseif ($mode === SportScoringEngine::ENTRY_DETAILED) {
                $scoreDetails = array_replace(
                    SportScoringEngine::scoreMetadata($lockedMatch->score_details),
                    array_filter($validated['score_details'] ?? [], fn (mixed $value): bool => $value !== null),
                );
                $computed = $engine->computeSummary($lockedSport->sport_type, $scoreDetails, $homeScore, $awayScore);
                $homeScore = $computed['home_score'];
                $awayScore = $computed['away_score'];

                if (isset($computed['home_board_points'], $computed['away_board_points'])) {
                    $scoreDetails['home_board_points'] = $computed['home_board_points'];
                    $scoreDetails['away_board_points'] = $computed['away_board_points'];
                }
            } elseif (array_key_exists('score_details', $validated) && is_array($scoreDetails) && ! empty($scoreDetails)) {
                $computed = $engine->computeSummary($sportEvent->sport_type, $scoreDetails, $homeScore, $awayScore);
                $isChess = $engine->resolveProfile($sportEvent->sport_type) === SportScoringEngine::PROFILE_CHESS;

                if ($isChess && isset($computed['home_board_points'], $computed['away_board_points'])) {
                    $scoreDetails['home_board_points'] = $computed['home_board_points'];
                    $scoreDetails['away_board_points'] = $computed['away_board_points'];
                    $homeScore = $computed['home_score'];
                    $awayScore = $computed['away_score'];
                } else {
                    if (! array_key_exists('home_score', $validated) || $homeScore === null) {
                        $homeScore = $computed['home_score'];
                    }
                    if (! array_key_exists('away_score', $validated) || $awayScore === null) {
                        $awayScore = $computed['away_score'];
                    }
                }
            }

            $preservedScoreDetails = $scoreDetails;
            if ($nextResultType === SportMatch::RESULT_FORFEIT) {
                if (is_array($lockedMatch->score_details)) {
                    $preservedScoreDetails = array_filter([
                        'discipline' => $lockedMatch->score_details['discipline'] ?? null,
                        'division' => $lockedMatch->score_details['division'] ?? null,
                        'mode' => $lockedMatch->score_details['mode'] ?? null,
                    ]);
                    if (empty($preservedScoreDetails)) {
                        $preservedScoreDetails = null;
                    }
                } else {
                    $preservedScoreDetails = null;
                }
            }

            $lockedMatch->update([
                'home_team_id' => array_key_exists('home_team_id', $validated) ? $validated['home_team_id'] : $lockedMatch->home_team_id,
                'away_team_id' => array_key_exists('away_team_id', $validated) ? $validated['away_team_id'] : $lockedMatch->away_team_id,
                'round' => $validated['round'] ?? $lockedMatch->round,
                'scheduled_at' => $scheduledAt,
                'venue' => array_key_exists('venue', $validated) ? $validated['venue'] : $lockedMatch->venue,
                'status' => $nextStatus,
                'home_score' => $nextResultType === SportMatch::RESULT_FORFEIT
                    ? null
                    : $homeScore,
                'away_score' => $nextResultType === SportMatch::RESULT_FORFEIT
                    ? null
                    : $awayScore,
                'score_details' => $preservedScoreDetails,
                'result_type' => $nextResultType,
                'awarded_winner_team_id' => $nextResultType === SportMatch::RESULT_FORFEIT
                    ? ($validated['awarded_winner_team_id'] ?? $lockedMatch->awarded_winner_team_id)
                    : ($nextResultType === SportMatch::RESULT_BYE
                        ? $lockedMatch->awarded_winner_team_id
                        : null),
            ]);

            $participantsChanged = $lockedMatch->wasChanged(['home_team_id', 'away_team_id']);
            $lockedMatch->refresh();

            if ($request->boolean('correct_completed')) {
                $generator->correctAdvancement($lockedSport, $lockedMatch, $previousWinner, $previousLoser);
            } elseif (
                ! $wasCompleted
                && $lockedMatch->status === SportMatch::STATUS_COMPLETED
            ) {
                $generator->advanceWinner($lockedMatch);
            } elseif ($participantsChanged) {
                $generator->resolvePendingMatch($lockedMatch);
            }
        });
        app(OrganizationContext::class)->stamp($match->fresh());

        if ($match->fresh()->status !== SportMatch::STATUS_IN_PROGRESS) {
            app(LiveSportScore::class)->forget($match);
        }

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Match updated.');
    }

    public function destroy(Request $request, Event $event, SportEvent $sportEvent, SportMatch $match): RedirectResponse
    {
        $this->authorizeSport($request, $event, $sportEvent);
        $this->ensureMatchBelongsToSport($sportEvent, $match);

        if ($match->isPlayoff()) {
            throw ValidationException::withMessages([
                'match' => 'Generated playoff matches cannot be deleted.',
            ]);
        }

        $match->newQuery()->whereKey($match->getKey())->delete();
        app(LiveSportScore::class)->forget($match);

        CompetitionUpdated::dispatch($event->id);

        return back()->with('toast_success', 'Match removed.');
    }

    private function authorizeSport(Request $request, Event $event, SportEvent $sportEvent): void
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();
        Gate::forUser($organization)->authorize('update', $event);

        if ($sportEvent->event_id !== $event->id) {
            abort(404);
        }

        abort_if($sportEvent->isSwiss(), 403, 'Use the Campus Swiss Rounds view.');
    }

    private function ensureMatchBelongsToSport(SportEvent $sportEvent, SportMatch $match): void
    {
        if ($match->sport_event_id !== $sportEvent->id) {
            abort(404);
        }
    }
}
