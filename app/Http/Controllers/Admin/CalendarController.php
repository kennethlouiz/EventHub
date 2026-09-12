<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Event;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CalendarController extends Controller
{
    /**
     * Display the campus-wide administrative master calendar.
     */
    public function index(Request $request): Response
    {
        Event::syncLifecycleStatuses();

        $events = Event::query()
            ->with(['organization', 'collaborators'])
            ->withCount(['registrations', 'attendances'])
            ->orderBy('start_datetime')
            ->get();

        return Inertia::render('admin/calendar', [
            'events' => EventResource::collection($events),
        ]);
    }
}
