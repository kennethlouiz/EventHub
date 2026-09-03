<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\CertificateResource;
use App\Models\Event;
use App\Models\Student;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CertificateController extends Controller
{
    /**
     * List certificates issued to the authenticated student.
     */
    public function index(Request $request): Response
    {
        /** @var Student $student */
        $student = $request->user('student');

        Event::syncLifecycleStatuses();

        $certificates = $student->certificates()
            ->with(['event.organization', 'event.collaborators', 'student:id,name'])
            ->when(
                $request->filled('event'),
                fn ($query) => $query->where('event_id', $request->integer('event')),
            )
            ->latest('issued_at')
            ->get();

        return Inertia::render('student/certificates', [
            'certificates' => CertificateResource::collection($certificates),
            'studentName' => $student->name,
        ]);
    }
}
