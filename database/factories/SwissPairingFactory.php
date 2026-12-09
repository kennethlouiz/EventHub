<?php

namespace Database\Factories;

use App\Models\SwissPairing;
use App\Models\SwissPlayer;
use App\Models\SwissRound;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<SwissPairing> */
class SwissPairingFactory extends Factory
{
    protected $model = SwissPairing::class;

    /**
     * Create two players under the resolved round's tournament, with seeds one/two.
     * Additional boards in that tournament should reuse an explicit roster and board
     * numbers rather than repeatedly generating the same default seeds.
     */
    public function definition(): array
    {
        return ['swiss_round_id' => SwissRound::factory(), 'board' => 1, 'white_player_id' => fn (array $attributes) => SwissPlayer::factory()->create(['swiss_tournament_id' => SwissRound::findOrFail($attributes['swiss_round_id'])->swiss_tournament_id])->id, 'black_player_id' => fn (array $attributes) => SwissPlayer::factory()->create(['swiss_tournament_id' => SwissRound::findOrFail($attributes['swiss_round_id'])->swiss_tournament_id, 'seed' => 2])->id];
    }
}
