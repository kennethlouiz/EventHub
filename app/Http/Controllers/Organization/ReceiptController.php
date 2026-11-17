<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReceiptResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Services\ReceiptService;
use App\Support\OrganizationContext;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ReceiptController extends Controller
{
    public function show(Event $event, EventRegistration $registration, ReceiptService $receipts): Response
    {
        Gate::forUser(app(OrganizationContext::class)->organization())->authorize('update', $event);
        $registration = $event->registrations()->receiptable()->with(['event.organization', 'event.collaborators', 'student'])->whereKey($registration->id)->firstOrFail();
        $receipt = $receipts->snapshot($registration);

        return Inertia::render('student/receipt', [
            'receipt' => new ReceiptResource($receipt),
            'payer' => $receipt->receipt_snapshot['payer'],
            'backUrl' => route('organization.events.participants', $event, absolute: false),
        ]);
    }
}
