<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One Swiss board or single-player bye. Point fields are integer hundredths.
 * The tournament service validates mutually exclusive opponent/bye identities and
 * awards bye results on publication; RESULTS lists submitted non-bye outcomes only.
 */
class SwissPairing extends Model
{
    use HasFactory;

    public const RESULTS = ['white_win', 'black_win', 'draw', 'white_forfeit_win', 'black_forfeit_win', 'double_forfeit'];

    protected $fillable = ['swiss_round_id', 'board', 'white_player_id', 'black_player_id', 'bye_player_id', 'result', 'white_points', 'black_points', 'bye_points'];

    protected function casts(): array
    {
        return ['board' => 'integer', 'white_points' => 'integer', 'black_points' => 'integer', 'bye_points' => 'integer'];
    }

    public function round(): BelongsTo
    {
        return $this->belongsTo(SwissRound::class, 'swiss_round_id');
    }
}
