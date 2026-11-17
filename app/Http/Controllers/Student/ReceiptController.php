<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReceiptResource;
use App\Models\EventRegistration;
use App\Models\Student;
use App\Services\ReceiptService;
use Illuminate\Database\Eloquent\Relations\HasMany;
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

        $receipts = $this->eligibleRegistrations($student)
            ->orderByDesc('fee_paid_at')
            ->get();

        return Inertia::render('student/receipts', [
            'receipts' => ReceiptResource::collection($receipts),
        ]);
    }

    public function show(Request $request, EventRegistration $registration, ReceiptService $receipts): Response
    {
        /** @var Student $student */
        $student = $request->user('student');
        $receipt = $receipts->snapshot($this->eligibleRegistrations($student)->whereKey($registration->id)->firstOrFail());

        return Inertia::render('student/receipt', [
            'receipt' => new ReceiptResource($receipt),
            'payer' => $receipt->receipt_snapshot['payer'],
            'backUrl' => route('student.receipts', absolute: false),
        ]);
    }

    /**
     * @return HasMany<EventRegistration, Student>
     */
    private function eligibleRegistrations(Student $student): HasMany
    {
        return $student->registrations()
            ->receiptable()
            ->with(['event.organization', 'event.collaborators', 'student']);
    }
}
