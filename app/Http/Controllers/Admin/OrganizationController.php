<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrganizationResource;
use App\Models\Organization;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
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
        $organizations = Organization::query()
            ->withCount('events')
            ->when($request->string('search')->isNotEmpty(), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(function ($inner) use ($search) {
                    $inner->where('organization_name', 'like', "%{$search}%")
                        ->orWhere('name', 'like', "%{$search}%")
                        ->orWhere('acronym', 'like', "%{$search}%");
                });
            })
            ->orderBy('organization_name')
            ->paginate(10)
            ->withQueryString();

        $departmentCounts = Organization::query()
            ->selectRaw('department, COUNT(*) as total')
            ->groupBy('department')
            ->pluck('total', 'department');

        return Inertia::render('admin/organizations', [
            'organizations' => OrganizationResource::collection($organizations),
            'stats' => [
                'total' => Organization::count(),
                'approved' => Organization::where('status', 'approved')->count(),
                'pending' => Organization::where('status', 'pending')->count(),
            ],
            'departmentCounts' => $departmentCounts,
            'filters' => ['search' => $request->string('search')->toString()],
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

        $organization->update(['status' => $validated['status']]);

        return back()->with('toast_success', "Organization marked as {$validated['status']}.");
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
