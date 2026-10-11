<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrganizationResource;
use App\Mail\OrganizationStatusUpdatedMail;
use App\Models\Organization;
use App\Models\OrganizationUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationController extends Controller
{
    /**
     * List all organizations with stats and per-department counts.
     */
    public function index(Request $request): Response
    {
        $search = $request->string('search')->toString();
        $department = $request->string('department')->toString();
        $status = $request->string('status')->toString();
        $perPage = min(max($request->integer('per_page', 10), 5), 100);
        $sortBy = $request->string('sort_by', 'name')->toString();
        $sortDirection = strtolower($request->string('sort_direction', 'asc')->toString()) === 'desc' ? 'desc' : 'asc';

        $allowedSortColumns = [
            'name' => 'name',
            'acronym' => 'acronym',
            'email' => 'email',
            'department' => 'department',
            'status' => 'status',
            'events_count' => 'events_count',
            'created_at' => 'created_at',
        ];
        $orderColumn = $allowedSortColumns[$sortBy] ?? 'name';

        $organizations = Organization::query()
            ->withCount('events')
            ->with([
                'officerMemberships' => fn ($query) => $query->whereHas('student')->orderBy('position'),
                'officerMemberships.student',
            ])
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($inner) use ($search) {
                    $inner->where('name', 'like', "%{$search}%")
                        ->orWhere('acronym', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->when($department !== '' && $department !== 'all', function ($query) use ($department) {
                if (strtolower($department) === 'institutional') {
                    $query->where('affiliation_type', Organization::AFFILIATION_INSTITUTIONAL);
                } else {
                    $dept = strtoupper($department);
                    $query->where('affiliation_type', Organization::AFFILIATION_COLLEGE)
                        ->where(function ($sub) use ($dept, $department) {
                            $sub->where('department', $dept)
                                ->orWhere('department', $department);
                        });
                }
            })
            ->when($status !== '' && $status !== 'all', function ($query) use ($status) {
                $query->where('status', strtolower($status));
            })
            ->orderBy($orderColumn, $sortDirection)
            ->paginate($perPage)
            ->withQueryString();

        $departmentCounts = Organization::query()
            ->where('affiliation_type', Organization::AFFILIATION_COLLEGE)
            ->whereNotNull('department')
            ->selectRaw('department, COUNT(*) as total')
            ->groupBy('department')
            ->pluck('total', 'department');

        $pendingUpdateRequests = OrganizationUpdateRequest::query()
            ->with('organization')
            ->where('status', OrganizationUpdateRequest::STATUS_PENDING)
            ->latest()
            ->get()
            ->map(fn (OrganizationUpdateRequest $req) => [
                'id' => $req->id,
                'organization_id' => $req->organization_id,
                'organization' => [
                    'id' => $req->organization->id,
                    'name' => $req->organization->name,
                    'acronym' => $req->organization->acronym,
                    'email' => $req->organization->email,
                    'logo' => $req->organization->logo,
                    'affiliation_type' => $req->organization->affiliation_type,
                    'department' => $req->organization->department,
                    'affiliation_label' => $req->organization->affiliationLabel(),
                ],
                'requested_name' => $req->name,
                'requested_acronym' => $req->acronym,
                'requested_affiliation_type' => $req->affiliation_type,
                'requested_department' => $req->department,
                'requested_affiliation_label' => $req->affiliationLabel(),
                'old_name' => $req->old_name ?? $req->organization->name,
                'old_acronym' => $req->old_acronym ?? $req->organization->acronym,
                'old_affiliation_type' => $req->old_affiliation_type ?? $req->organization->affiliation_type,
                'old_department' => $req->old_department ?? $req->organization->department,
                'old_affiliation_label' => $req->oldAffiliationLabel(),
                'status' => $req->status,
                'created_at' => optional($req->created_at)->toIso8601String(),
            ]);

        return Inertia::render('admin/organizations', [
            'organizations' => OrganizationResource::collection($organizations),
            'stats' => [
                'total' => Organization::count(),
                'approved' => Organization::where('status', 'approved')->count(),
                'pending' => Organization::where('status', 'pending')->count(),
                'rejected' => Organization::where('status', 'rejected')->count(),
            ],
            'pendingUpdateRequests' => $pendingUpdateRequests,
            'departmentCounts' => $departmentCounts,
            'institutionalCount' => Organization::query()
                ->where('affiliation_type', Organization::AFFILIATION_INSTITUTIONAL)
                ->count(),
            'filters' => [
                'search' => $search,
                'department' => $department ?: 'all',
                'status' => $status ?: 'all',
                'per_page' => $perPage,
                'sort_by' => $sortBy,
                'sort_direction' => $sortDirection,
            ],
        ]);
    }

    /**
     * Update an organization's approval status.
     */
    public function update(Request $request, Organization $organization): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['pending', 'approved', 'rejected'])],
        ]);

        $newStatus = $validated['status'];
        $statusChanged = $organization->status !== $newStatus;

        $organization->update(['status' => $newStatus]);

        // Notify the organization email when approved or rejected
        if ($statusChanged && in_array($newStatus, ['approved', 'rejected'], true)) {
            try {
                Mail::to($organization->email)->send(
                    new OrganizationStatusUpdatedMail($organization, $newStatus)
                );
            } catch (\Throwable $e) {
                Log::error('Failed to send organization status update email', [
                    'organization_id' => $organization->id,
                    'email' => $organization->email,
                    'status' => $newStatus,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return back()->with('toast_success', "Organization marked as {$newStatus}. Notification sent.");
    }

    /**
     * Toggle organization account suspension.
     */
    public function toggleSuspension(Organization $organization): RedirectResponse
    {
        if ($organization->isSuspended()) {
            $organization->update(['suspended_at' => null]);

            return back()->with('toast_success', "{$organization->name} account has been reactivated.");
        }

        $organization->update(['suspended_at' => now()]);

        return back()->with('toast_success', "{$organization->name} account has been suspended.");
    }

    /**
     * Delete an organization.
     */
    public function destroy(Organization $organization): RedirectResponse
    {
        $organization->delete();

        return back()->with('toast_success', 'Organization removed.');
    }
}
