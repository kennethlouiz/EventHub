<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use Inertia\Inertia;
use Inertia\Response;

class SportController extends Controller
{
    /**
     * List published sports and competition events for students.
     */
    public function index(): Response
    {
        $events = Event::query()
            ->published()
            ->whereHas('sportEvent')
            ->with(['organization', 'sportEvent'])
            ->orderBy('start_datetime')
            ->get();

        return Inertia::render('student/sports', [
            'events' => EventResource::collection($events),
        ]);
    }
}
