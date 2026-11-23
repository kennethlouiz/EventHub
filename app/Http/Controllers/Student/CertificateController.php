<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\CertificateResource;
use App\Models\Certificate;
use App\Models\Event;
use App\Models\Student;
use App\Services\StudentCertificateFile;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\HeaderUtils;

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

    public function image(Request $request, Certificate $certificate, StudentCertificateFile $file): HttpResponse
    {
        abort_unless($certificate->student_id === $request->user('student')->id, 404);

        try {
            $png = $file->png($certificate);
        } catch (LockTimeoutException|RuntimeException $exception) {
            report($exception);
            abort(503, 'Certificate image is unavailable.');
        }

        $disposition = $request->boolean('download')
            ? HeaderUtils::DISPOSITION_ATTACHMENT
            : HeaderUtils::DISPOSITION_INLINE;

        return response($png, 200, [
            'Content-Type' => 'image/png',
            'Content-Disposition' => HeaderUtils::makeDisposition($disposition, "{$certificate->certificate_code}.png"),
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
