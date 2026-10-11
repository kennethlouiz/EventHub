<?php

namespace Tests\Unit;

use App\Support\Venues;
use PHPUnit\Framework\TestCase;

class VenuesTest extends TestCase
{
    public function test_options_returns_campus_presets(): void
    {
        $this->assertSame(Venues::OPTIONS, Venues::options());
    }

    public function test_is_preset_recognizes_known_venues(): void
    {
        $this->assertTrue(Venues::isPreset('CSPC Gymnasium'));
        $this->assertTrue(Venues::isPreset('  CSPC Field  '));
        $this->assertFalse(Venues::isPreset('Custom Hall'));
        $this->assertFalse(Venues::isPreset(null));
        $this->assertFalse(Venues::isPreset(''));
    }
}
