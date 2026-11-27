<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    /**
     * Render the public landing page with live platform statistics.
     */
    public function index(): Response
    {
        return Inertia::render('welcome', [
            'canRegister' => true,
            'stats' => [
                'activeOrganizations' => Organization::query()
                    ->where('status', 'approved')
                    ->whereNull('suspended_at')
                    ->count(),
                'eventsHosted' => Event::query()
                    ->whereIn('status', ['published', 'ongoing', 'completed'])
                    ->count(),
                'students' => Student::query()
                    ->whereNull('suspended_at')
                    ->count(),
            ],
        ]);
    }
}
