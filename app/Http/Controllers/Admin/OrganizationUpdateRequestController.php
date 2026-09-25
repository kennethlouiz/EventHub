<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\OrganizationUpdateRequestResolvedMail;
use App\Models\OrganizationUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class OrganizationUpdateRequestController extends Controller
{
    /**
     * Approve an organization profile update request.
     */
    public function approve(Request $request, OrganizationUpdateRequest $updateRequest): RedirectResponse
    {
        if (! $updateRequest->isPending()) {
            return back()->with('toast_error', 'This request is no longer pending.');
        }

        $organization = $updateRequest->organization;

        $organization->update([
            'name' => $updateRequest->name,
            'acronym' => $updateRequest->acronym,
            'affiliation_type' => $updateRequest->affiliation_type,
            'department' => $updateRequest->department,
        ]);

        $admin = $request->user('admin');

        $updateRequest->update([
            'status' => OrganizationUpdateRequest::STATUS_APPROVED,
            'reviewed_by' => $admin?->id,
            'reviewed_at' => now(),
        ]);

        try {
            Mail::to($organization->email)->send(
                new OrganizationUpdateRequestResolvedMail($updateRequest, 'approved')
            );
        } catch (\Throwable $e) {
            Log::error('Failed to send organization update approval email', [
                'request_id' => $updateRequest->id,
                'email' => $organization->email,
                'error' => $e->getMessage(),
            ]);
        }

        return back()->with('toast_success', "Update request for \"{$organization->name}\" approved and changes applied.");
    }

    /**
     * Reject an organization profile update request.
     */
    public function reject(Request $request, OrganizationUpdateRequest $updateRequest): RedirectResponse
    {
        if (! $updateRequest->isPending()) {
            return back()->with('toast_error', 'This request is no longer pending.');
        }

        $validated = $request->validate([
            'admin_notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $admin = $request->user('admin');

        $updateRequest->update([
            'status' => OrganizationUpdateRequest::STATUS_REJECTED,
            'admin_notes' => $validated['admin_notes'] ?? null,
            'reviewed_by' => $admin?->id,
            'reviewed_at' => now(),
        ]);

        try {
            Mail::to($updateRequest->organization->email)->send(
                new OrganizationUpdateRequestResolvedMail(
                    $updateRequest,
                    'rejected',
                    $validated['admin_notes'] ?? null
                )
            );
        } catch (\Throwable $e) {
            Log::error('Failed to send organization update rejection email', [
                'request_id' => $updateRequest->id,
                'email' => $updateRequest->organization->email,
                'error' => $e->getMessage(),
            ]);
        }

        return back()->with('toast_success', 'Organization update request has been rejected.');
    }
}
