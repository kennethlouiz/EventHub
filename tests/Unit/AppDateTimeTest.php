<?php

namespace Tests\Unit;

use App\Support\AppDateTime;
use Carbon\Carbon;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class AppDateTimeTest extends TestCase
{
    #[Test]
    public function it_formats_datetimes_as_app_timezone_wall_clock_strings(): void
    {
        config(['app.timezone' => 'Asia/Manila']);

        $value = Carbon::parse('2026-08-02 08:00:00', 'Asia/Manila');

        $this->assertSame('2026-08-02T08:00:00', AppDateTime::toAppString($value));
    }

    #[Test]
    public function it_returns_null_for_null_values(): void
    {
        $this->assertNull(AppDateTime::toAppString(null));
    }
}
