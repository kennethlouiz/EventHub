<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReceiptResource;
use App\Models\Student;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ReceiptController extends Controller
{
    /**
     * List payment receipts for the authenticated student.
     */
    public function index(Request $request): Response
    {
        /** @var Student $student */
        $student = $request->user('student');

        $receipts = $student->registrations()
            ->whereIn('status', ['registered', 'waitlisted'])
            ->feePaid()
            ->whereHas('event', fn ($query) => $query->where('fee', '>', 0))
            ->with(['event.organization', 'event.collaborators'])
            ->orderByDesc('fee_paid_at')
            ->get();

        return Inertia::render('student/receipts', [
            'receipts' => ReceiptResource::collection($receipts),
        ]);
    }
}
