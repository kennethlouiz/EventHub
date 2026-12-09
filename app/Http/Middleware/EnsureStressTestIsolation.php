<?php

namespace App\Http\Middleware;

use App\Support\StressTestIsolation;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureStressTestIsolation
{
    /**
     * Hide stress-test endpoints with 404 unless the isolation feature is enabled.
     * This flag check delegates environment/database safeguards to StressTestIsolation.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(StressTestIsolation::enabled(), 404);

        return $next($request);
    }
}
