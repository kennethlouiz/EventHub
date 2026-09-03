<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\UpdateCertificateTemplateRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Organization;
use App\Support\EventPersistence;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class CertificateTemplateController extends Controller
{
    /**
     * Show the certificate template editor for a published, ongoing, or completed event.
     */
    public function edit(Request $request, Event $event): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        abort_unless(
            $event->canManageEvaluationForm(),
            403,
            'Certificates can only be managed for published, ongoing, or completed events.',
        );

        $event->load(['sportEvents', 'culturalEvents', 'organization'])
            ->loadCount(['registrations', 'attendances']);

        return Inertia::render('organization/events/certificate', [
            'event' => new EventResource($event),
        ]);
    }

    /**
     * Upload or update the event certificate template and name overlay.
     */
    public function update(UpdateCertificateTemplateRequest $request, Event $event): RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        abort_unless(
            $event->canManageEvaluationForm(),
            403,
            'Certificates can only be managed for published, ongoing, or completed events.',
        );

        $validated = $request->validated();
        $oldPath = $event->certificate_template;

        $event->certificate_name_offset_y = (int) $validated['certificate_name_offset_y'];
        $event->certificate_name_font_size = (int) $validated['certificate_name_font_size'];

        $storedPath = EventPersistence::storeCertificateTemplate($request);
        $shouldRemove = $request->boolean('remove_template') && $storedPath === null;

        if ($storedPath !== null) {
            if ($oldPath) {
                Storage::disk('public')->delete($oldPath);
            }

            $event->certificate_template = $storedPath;
        } elseif ($shouldRemove) {
            if ($oldPath) {
                Storage::disk('public')->delete($oldPath);
            }

            $event->certificate_template = null;
        }

        $event->save();
        app(OrganizationContext::class)->stamp($event);

        return redirect()
            ->route('organization.events.certificate.edit', $event)
            ->with('toast_success', 'Certificate template saved.');
    }
}
