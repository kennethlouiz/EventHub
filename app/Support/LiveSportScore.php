<?php

namespace App\Support;

use App\Models\SportMatch;
use Illuminate\Support\Facades\Cache;

/**
 * Store transient in-progress scores separately from committed match results.
 *
 * Reads are hidden when the match is not in progress. Drafts expire after one
 * day in realtime.live_score_cache_store; cache loss does not erase DB results.
 */
class LiveSportScore
{
    /** @return array{home_score: int, away_score: int, score_details: array<string, mixed>|null, score_display: string|null}|null */
    public function get(SportMatch $match): ?array
    {
        if ($match->status !== SportMatch::STATUS_IN_PROGRESS) {
            return null;
        }

        return Cache::store(config('realtime.live_score_cache_store', 'file'))->get($this->key($match));
    }

    /**
     * @param  array{home_score: int, away_score: int, score_details: array<string, mixed>|null, score_display: string|null}  $score
     */
    public function put(SportMatch $match, array $score): void
    {
        Cache::store(config('realtime.live_score_cache_store', 'file'))->put($this->key($match), $score, now()->addDay());
    }

    public function forget(SportMatch $match): void
    {
        Cache::store(config('realtime.live_score_cache_store', 'file'))->forget($this->key($match));
    }

    private function key(SportMatch $match): string
    {
        return 'competition.live-score.'.$match->id;
    }
}
