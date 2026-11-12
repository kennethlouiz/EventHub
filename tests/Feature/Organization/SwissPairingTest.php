<?php

use App\Support\SwissPairingGenerator;
use Illuminate\Validation\ValidationException;

function swissRows(int $count): array
{
    return array_map(fn ($i) => ['id' => $i, 'seed' => $i, 'points_units' => 0, 'withdrawn' => false, 'opponents' => [], 'colours' => [], 'had_bye' => false], range(1, $count));
}

test('first round pairs seeded halves deterministically with the lowest seed receiving an odd bye', function () {
    $generator = new SwissPairingGenerator;
    $pairs = $generator->generate(swissRows(8), 1);
    expect($pairs)->toBe($generator->generate(swissRows(8), 1));
    expect(array_values(array_filter([$pairs[0]['white_player_id'], $pairs[0]['black_player_id']])))->toBe([1, 5]);
    $odd = $generator->generate(swissRows(7), 1);
    expect($odd[3]['bye_player_id'])->toBe(7);
});

test('later pairings prioritize similar scores colour balance and prevent repeats', function () {
    $rows = swissRows(4);
    $rows[0]['points_units'] = $rows[1]['points_units'] = 100;
    $rows[0]['colours'] = ['w', 'w'];
    $rows[1]['colours'] = ['b', 'b'];
    $rows[0]['opponents'] = [3];
    $rows[2]['opponents'] = [1];
    $pairs = (new SwissPairingGenerator)->generate($rows, 2);
    expect($pairs[0])->toMatchArray(['white_player_id' => 2, 'black_player_id' => 1]);
    foreach ($pairs as $pair) {
        expect([$pair['white_player_id'], $pair['black_player_id']])->not->toBe([1, 3]);
    }
});

test('search bounds and impossible pairings fail without relaxing constraints', function () {
    expect(fn () => (new SwissPairingGenerator(0))->generate(swissRows(4), 2))->toThrow(ValidationException::class);
    $rows = swissRows(2);
    $rows[0]['opponents'] = [2];
    $rows[1]['opponents'] = [1];
    expect(fn () => (new SwissPairingGenerator)->generate($rows, 2))->toThrow(ValidationException::class);
});

test('the next eligible lowest scoring player receives a bye and withdrawn players are excluded', function () {
    $rows = swissRows(6);
    $rows[5]['withdrawn'] = true;
    $rows[4]['had_bye'] = true;
    $pairs = (new SwissPairingGenerator)->generate($rows, 2);
    expect($pairs[2]['bye_player_id'])->toBe(4);
    expect(json_encode($pairs))->not->toContain(':6');
});
