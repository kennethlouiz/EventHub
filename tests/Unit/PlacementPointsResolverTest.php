<?php

namespace Tests\Unit;

use App\Support\CspcIntramuralsRules;
use PHPUnit\Framework\TestCase;

class PlacementPointsResolverTest extends TestCase
{
    public function test_missing_overrides_preserve_all_default_tiers(): void
    {
        foreach (['Basketball' => 25, 'Badminton' => 20, 'Chess' => 8, 'Pop Solo' => 5, 'Mr. and Ms. Intrams' => 8] as $type => $points) {
            $this->assertSame($points, CspcIntramuralsRules::getGeneralPoints($type, 1));
            $this->assertSame(CspcIntramuralsRules::generalPointsTable($type), CspcIntramuralsRules::generalPointsTable($type, []));
        }
    }

    public function test_partial_overrides_preserve_defaults_and_zero_is_a_valid_override(): void
    {
        $points = ['champion' => 0, 'participation' => 9];
        $this->assertSame(0, CspcIntramuralsRules::getGeneralPoints('Basketball', 1, $points));
        $this->assertSame(20, CspcIntramuralsRules::getGeneralPoints('Basketball', 2, $points));
        $this->assertSame(15, CspcIntramuralsRules::getGeneralPoints('Basketball', 3, $points));
        $this->assertSame(9, CspcIntramuralsRules::getGeneralPoints('Basketball', 4, $points));
        $this->assertSame(9, CspcIntramuralsRules::getGeneralPoints('Basketball', 15, $points));
        $this->assertSame(25, CspcIntramuralsRules::getGeneralPoints('Basketball', 1));
    }

    public function test_pageant_placements_have_separate_overrides(): void
    {
        $points = ['third_runner_up' => 0, 'fourth_runner_up' => 12];
        $this->assertSame(0, CspcIntramuralsRules::getGeneralPoints('Mr. and Ms. Intrams', 4, $points));
        $this->assertSame(12, CspcIntramuralsRules::getGeneralPoints('Mr. and Ms. Intrams', 5, $points));
        $this->assertSame(2, CspcIntramuralsRules::getGeneralPoints('Mr. and Ms. Intrams', 6, $points));
    }

    public function test_an_unknown_category_has_zero_defaults_and_can_be_configured(): void
    {
        $this->assertNull(CspcIntramuralsRules::generalPointsTable('Custom category'));
        $this->assertSame(0, CspcIntramuralsRules::getGeneralPoints('Custom category', 1));
        $this->assertSame(30, CspcIntramuralsRules::getGeneralPoints('Custom category', 1, ['champion' => 30]));
        $this->assertSame(0, CspcIntramuralsRules::getGeneralPoints('Custom category', 2, ['champion' => 30]));
    }
}
