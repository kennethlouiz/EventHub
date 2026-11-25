<?php

namespace App\Http\Middleware;

use App\Support\StressTestIsolation;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureStressTestIsolation
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(StressTestIsolation::enabled(), 404);

        return $next($request);
    }
}
