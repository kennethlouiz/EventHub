<?php

use App\Support\CspcIntramuralsRules;

test('intramurals rules support official formats from 2025 proposal', function () {
    expect(CspcIntramuralsRules::defaultFormatForSport("Basketball (Men's)"))->toBe(CspcIntramuralsRules::FORMAT_DOUBLE_ELIMINATION);
    expect(CspcIntramuralsRules::defaultFormatForSport("Basketball (Women's)"))->toBe(CspcIntramuralsRules::FORMAT_DOUBLE_ELIMINATION);
    expect(CspcIntramuralsRules::defaultFormatForSport('Basketball'))->toBe(CspcIntramuralsRules::FORMAT_DOUBLE_ELIMINATION);
    expect(CspcIntramuralsRules::defaultFormatForSport("Volleyball (Women's)"))->toBe(CspcIntramuralsRules::FORMAT_SINGLE_ELIMINATION);
    expect(CspcIntramuralsRules::defaultFormatForSport("Sepak Takraw (Men's)"))->toBe(CspcIntramuralsRules::FORMAT_SINGLE_ELIMINATION);
    expect(CspcIntramuralsRules::defaultFormatForSport("Arnis (Men's)"))->toBe(CspcIntramuralsRules::FORMAT_SINGLE_ELIMINATION);
    expect(CspcIntramuralsRules::defaultFormatForSport("Taekwondo (Women's)"))->toBe(CspcIntramuralsRules::FORMAT_SINGLE_ELIMINATION);
    expect(CspcIntramuralsRules::defaultFormatForSport("Athletics (Men's)"))->toBe(CspcIntramuralsRules::FORMAT_SINGLE_ELIMINATION);

    expect(CspcIntramuralsRules::defaultFormatForSport("Badminton (Men's)"))->toBe(CspcIntramuralsRules::FORMAT_DOUBLE_ELIMINATION);
    expect(CspcIntramuralsRules::defaultFormatForSport("Table Tennis (Women's)"))->toBe(CspcIntramuralsRules::FORMAT_DOUBLE_ELIMINATION);
    expect(CspcIntramuralsRules::defaultFormatForSport("Lawn Tennis (Men's)"))->toBe(CspcIntramuralsRules::FORMAT_DOUBLE_ELIMINATION);

    expect(CspcIntramuralsRules::defaultFormatForSport("Chess (Men's)"))->toBe(CspcIntramuralsRules::FORMAT_ROUND_ROBIN);
    expect(CspcIntramuralsRules::defaultFormatForSport('E-Games (Mobile Legends: Bang Bang)'))->toBe(CspcIntramuralsRules::FORMAT_SINGLE_ELIMINATION);
    expect(CspcIntramuralsRules::defaultFormatForSport('E-Games (Call of Duty: Mobile)'))->toBe(CspcIntramuralsRules::FORMAT_SINGLE_ELIMINATION);
});

test('intramurals rules award official general points per tier', function () {
    // Tier 25
    expect(CspcIntramuralsRules::getGeneralPoints('Basketball', 1))->toBe(25);
    expect(CspcIntramuralsRules::getGeneralPoints('Volleyball', 2))->toBe(20);
    expect(CspcIntramuralsRules::getGeneralPoints('Athletics', 3))->toBe(15);
    expect(CspcIntramuralsRules::getGeneralPoints('Taekwondo', 4))->toBe(5);

    // Tier 20
    expect(CspcIntramuralsRules::getGeneralPoints('Badminton', 1))->toBe(20);
    expect(CspcIntramuralsRules::getGeneralPoints('Table Tennis', 2))->toBe(15);
    expect(CspcIntramuralsRules::getGeneralPoints('Sepak Takraw', 3))->toBe(10);
    expect(CspcIntramuralsRules::getGeneralPoints('Hip Hop Dance', 4))->toBe(5);
    expect(CspcIntramuralsRules::getGeneralPoints('E-Games (Mobile Legends: Bang Bang)', 1))->toBe(20);
    expect(CspcIntramuralsRules::getGeneralPoints('E-Games (Call of Duty: Mobile)', 2))->toBe(15);

    // Tier 8
    expect(CspcIntramuralsRules::getGeneralPoints('Chess', 1))->toBe(8);
    expect(CspcIntramuralsRules::getGeneralPoints('Dance Sports', 2))->toBe(6);
    expect(CspcIntramuralsRules::getGeneralPoints('Vocal Duet', 3))->toBe(4);
    expect(CspcIntramuralsRules::getGeneralPoints('Chess', 4))->toBe(2);

    // Tier 5
    expect(CspcIntramuralsRules::getGeneralPoints('Pop Solo', 1))->toBe(5);
    expect(CspcIntramuralsRules::getGeneralPoints('Extemporaneous Speech / Dagliang Talumpati', 2))->toBe(4);
    expect(CspcIntramuralsRules::getGeneralPoints('Story Telling / Pagkukwento', 3))->toBe(3);
    expect(CspcIntramuralsRules::getGeneralPoints('Painting', 4))->toBe(1);
});

test('cultural event rubrics preserve confirmed weights and flag proposal gaps', function () {
    $specs = CspcIntramuralsRules::culturalEventSpecs();

    expect($specs)->toHaveKey('Extemporaneous Speech / Dagliang Talumpati');
    expect($specs)->toHaveKey('Story Telling / Pagkukwento');
    expect($specs)->toHaveKey('Essay Writing / Pagsulat ng Sanaysay');
    expect($specs)->toHaveKey('Radio Drama');
    expect($specs)->toHaveKey('Pop Solo');
    expect($specs)->toHaveKey('Vocal Solo (Kundiman)');
    expect($specs)->toHaveKey('Vocal Duet');
    expect($specs)->toHaveKey('Instrumental Solo');
    expect($specs)->toHaveKey('Philippine Folk Dance');
    expect($specs)->toHaveKey('Hip Hop Dance');
    expect($specs)->toHaveKey('Contemporary Dance');
    expect($specs)->toHaveKey('Dance Sports');
    expect($specs)->toHaveKey('Cheer Dance Competition');
    expect($specs)->toHaveKey('Charcoal Rendering');
    expect($specs)->toHaveKey('Pencil Drawing');
    expect($specs)->toHaveKey('Painting');
    expect($specs)->toHaveKey('On-the-Spot Poster Making');
    expect($specs)->toHaveKey('Photography');
    expect($specs)->toHaveKey('Academic Contest / Quiz Bowl');
    expect($specs)->toHaveKey('Mr. and Ms. Intramurals');

    foreach ($specs as $name => $spec) {
        if (isset($spec['confirmation_required'])) {
            continue;
        }

        $totalWeight = array_sum(array_column($spec['criteria'], 'weight'));
        expect($totalWeight)->toBe(100, "Criteria weights for {$name} must sum to 100");
    }

    expect(array_sum(array_column($specs['Essay Writing']['criteria'], 'weight')))->toBe(95)
        ->and($specs['Essay Writing'])->toHaveKey('confirmation_required')
        ->and($specs['Dance Sports'])->toHaveKey('confirmation_required')
        ->and($specs['Dance Sports (Latin)'])->toHaveKey('confirmation_required')
        ->and($specs['Dance Sports (Standard)']['disciplines'])->toBe('Standard (Waltz, Tango, Quickstep)')
        ->and($specs['Dance Sports (Third Kind)']['general_tier'])->toBe('TIER_8')
        ->and($specs['Cheer Dance Competition']['general_tier'])->toBeNull()
        ->and($specs['Mr. and Ms. Intramurals']['criteria'])->toBeEmpty();
});

test('official templates match approved divisions and roster limits', function () {
    $templates = collect(CspcIntramuralsRules::getOfficialSportsTemplates())->keyBy('sport_type');

    expect($templates)->not->toHaveKey("Sepak Takraw (Women's)")
        ->and($templates["Sepak Takraw (Men's)"]['max_players'])->toBe(4)
        ->and($templates["Chess (Men's)"]['min_players'])->toBe(4)
        ->and($templates["Chess (Women's)"]['min_players'])->toBe(4)
        ->and($templates)->not->toHaveKey("Badminton (Men's Singles A)")
        ->and($templates)->not->toHaveKey('Badminton (Mixed Doubles)')
        ->and($templates["Badminton (Men's)"]['min_players'])->toBe(4)
        ->and($templates["Badminton (Men's)"]['max_players'])->toBe(4)
        ->and($templates["Badminton (Women's)"]['min_players'])->toBe(4)
        ->and($templates)->not->toHaveKey("Table Tennis (Women's Singles A)")
        ->and($templates)->not->toHaveKey('Table Tennis (Mixed Doubles)')
        ->and($templates["Table Tennis (Men's)"]['min_players'])->toBe(4)
        ->and($templates["Table Tennis (Women's)"]['max_players'])->toBe(4)
        ->and($templates)->not->toHaveKey("Lawn Tennis (Men's Singles A)")
        ->and($templates["Lawn Tennis (Men's)"]['min_players'])->toBe(4)
        ->and($templates["Lawn Tennis (Women's)"]['max_players'])->toBe(4)
        ->and($templates["Athletics (Women's)"]['max_players'])->toBe(10)
        ->and($templates["Arnis (Men's)"]['max_players'])->toBe(6)
        ->and(CspcIntramuralsRules::getGeneralPoints('Cheer Dance Competition', 1))->toBe(0)
        ->and(CspcIntramuralsRules::getGeneralPoints('Dance Sports (Latin)', 1))->toBe(8);

    $cultural = collect(CspcIntramuralsRules::getOfficialCulturalTemplates())->pluck('cultural_type');
    expect($cultural)->toContain('Dance Sports (Latin)')
        ->and($cultural)->toContain('Dance Sports (Standard)')
        ->and($cultural)->toContain('Dance Sports (Third Kind)')
        ->and($cultural)->not->toContain('Dance Sports');
});

test('sport mechanics text accurately reflects house rules', function () {
    $bb = CspcIntramuralsRules::getSportMechanics('Basketball');
    expect($bb['duration'])->toContain('4 quarters × 10 minutes');
    expect($bb['clock_rule'])->toContain('Running time');
    expect($bb['overtime'])->toContain('sudden death');

    $vb = CspcIntramuralsRules::getSportMechanics('Volleyball');
    expect($vb['sets'])->toContain('20 points');
    expect($vb['sets'])->toContain('15 points');
    expect($vb['default_rule'])->toContain('six (6) eligible players');

    $tkd = CspcIntramuralsRules::getSportMechanics('Taekwondo');
    expect($tkd['round_victory'])->toContain('12-point difference');
    expect($tkd['round_victory'])->toContain('Gam-jeom');

    $mlbb = CspcIntramuralsRules::getSportMechanics('Mobile Legends');
    expect($mlbb['series'])->toContain('BO1');
    expect($mlbb['series'])->toContain('BO7');
    expect($mlbb['roster_limit'])->toContain('one reserve');
    expect($mlbb)->toHaveKey('confirmation_required');

    $codm = CspcIntramuralsRules::getSportMechanics('Call of Duty');
    expect($codm['confirmation_required'])->toContain('no event-specific format');
});
