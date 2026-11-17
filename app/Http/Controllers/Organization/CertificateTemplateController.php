<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\UpdateCertificateTemplateRequest;
use App\Http\Resources\EventResource;
use App\Models\Certificate;
use App\Models\Event;
use App\Models\Organization;
use App\Support\EventPersistence;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

class CertificateTemplateController extends Controller
{
    /**
     * Certificates hub: browse events, view certificate stats, configure templates, and bulk export.
     */
    public function index(Request $request): Response
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Event::syncLifecycleStatuses();

        $events = Event::query()
            ->accessibleForDuty($organization, OfficerDuties::CERTIFICATES)
            ->whereIn('status', ['published', 'ongoing', 'completed'])
            ->withCount([
                'certificates',
                'registrations' => fn ($query) => $query->whereIn('status', ['registered', 'waitlisted']),
                'attendances',
            ])
            ->orderByDesc('start_datetime')
            ->get([
                'id',
                'organization_id',
                'title',
                'status',
                'schedule_mode',
                'start_datetime',
                'end_datetime',
                'category',
                'competition_kind',
                'venue',
                'certificate_template',
                'certificate_name_offset_y',
                'certificate_name_offset_x',
                'certificate_name_font_size',
                'certificate_size',
            ]);

        $selectedEventId = $request->has('event') && $request->integer('event')
            ? $request->integer('event')
            : null;

        $selectedEvent = null;
        $certificatesCount = 0;

        if ($selectedEventId) {
            $event = Event::query()
                ->accessibleForDuty($organization, OfficerDuties::CERTIFICATES)
                ->findOrFail($selectedEventId);

            Gate::forUser($organization)->authorize('update', $event);

            abort_unless(
                $event->canManageEvaluationForm(),
                403,
                'Certificates can only be managed for published, ongoing, or completed events.',
            );

            $event->load(['sportEvents', 'culturalEvents', 'organization'])
                ->loadCount(['registrations', 'attendances']);

            $selectedEvent = (new EventResource($event))->resolve();
            $certificatesCount = Certificate::query()
                ->where('event_id', $event->id)
                ->count();
        }

        return Inertia::render('organization/certificates', [
            'events' => $events->map(fn (Event $event) => [
                'id' => $event->id,
                'title' => $event->title,
                'status' => $event->status,
                'schedule_mode' => $event->schedule_mode,
                'schedule_days' => $event->scheduleDaysPayload(),
                'start_datetime' => optional($event->start_datetime)->toIso8601String(),
                'end_datetime' => optional($event->end_datetime)->toIso8601String(),
                'category' => $event->category,
                'competition_kind' => $event->competition_kind,
                'venue' => $event->venue,
                'certificate_template' => $event->certificate_template,
                'certificate_size' => $event->certificate_size ?? 'a4_landscape',
                'has_custom_template' => ! empty($event->certificate_template),
                'certificates_count' => (int) $event->certificates_count,
                'registered_count' => (int) $event->registrations_count,
                'attendances_count' => (int) $event->attendances_count,
                'has_concluded' => $event->hasConcluded(),
            ])->values()->all(),
            'selectedEventId' => $selectedEventId,
            'selectedEvent' => $selectedEvent,
            'certificatesCount' => $certificatesCount,
        ]);
    }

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

        $certificatesCount = Certificate::query()
            ->where('event_id', $event->id)
            ->count();

        return Inertia::render('organization/events/certificate', [
            'event' => new EventResource($event),
            'certificatesCount' => $certificatesCount,
        ]);
    }

    /**
     * Export all issued certificates for an event as a single printable PDF.
     */
    public function exportBulkPdf(Request $request, Event $event): SymfonyResponse|RedirectResponse
    {
        /** @var Organization $organization */
        $organization = app(OrganizationContext::class)->organization();

        Gate::forUser($organization)->authorize('update', $event);

        abort_unless(
            $event->canManageEvaluationForm(),
            403,
            'Certificates can only be managed for published, ongoing, or completed events.',
        );

        $event->loadMissing('organization');

        $certificates = Certificate::query()
            ->where('event_id', $event->id)
            ->with(['student:id,name', 'event.organization'])
            ->orderBy('issued_at')
            ->get();

        if ($certificates->isEmpty()) {
            return redirect()
                ->route('organization.events.certificate.edit', $event)
                ->with('toast_error', 'No certificates have been issued for this event yet.');
        }

        // Base64-encode the template image so DomPDF can embed it without file path issues.
        $templateBase64 = null;
        $templateMime = 'image/png';

        if ($event->certificate_template && Storage::disk('public')->exists($event->certificate_template)) {
            $raw = Storage::disk('public')->get($event->certificate_template);
            $templateMime = Storage::disk('public')->mimeType($event->certificate_template) ?: 'image/png';
            $templateBase64 = 'data:'.$templateMime.';base64,'.base64_encode((string) $raw);
        }

        $baseFontSize = (int) ($event->certificate_name_font_size ?? 48);
        $offsetX = (int) ($event->certificate_name_offset_x ?? 50);
        $maxAllowedWidthPx = min(920.0, (float) (2 * min($offsetX, 100 - $offsetX) / 100.0 * 950.0));
        $maxFallbackWidthPt = 620.0;

        foreach ($certificates as $certificate) {
            $studentName = $certificate->student?->name ?? 'Participant';
            $certificate->scaled_font_size = self::calculateScaledFontSize($studentName, $baseFontSize, $maxAllowedWidthPx);
            $certificate->scaled_fallback_font_size = self::calculateScaledFontSize($studentName, 36, $maxFallbackWidthPt);
        }

        $certificateSize = $event->certificate_size ?? 'a4_landscape';

        $pdf = Pdf::loadView('certificates.bulk', [
            'event' => $event,
            'certificates' => $certificates,
            'templateBase64' => $templateBase64,
            'offsetY' => (int) ($event->certificate_name_offset_y ?? 48),
            'offsetX' => (int) ($event->certificate_name_offset_x ?? 50),
            'fontSize' => $baseFontSize,
            'certificateSize' => $certificateSize,
        ]);

        match ($certificateSize) {
            'letter_landscape' => $pdf->setPaper('letter', 'landscape'),
            'widescreen_16_9' => $pdf->setPaper([0, 0, 842.0, 473.6]),
            'a4_portrait' => $pdf->setPaper('a4', 'portrait'),
            default => $pdf->setPaper('a4', 'landscape'),
        };

        $filename = Str::kebab($event->title).'-certificates-'.now()->format('Y-m-d').'.pdf';

        return $pdf->download($filename);
    }

    /**
     * Compute an auto-fitted font size for a student name to guarantee it fits on a single line.
     */
    public static function calculateScaledFontSize(string $name, int $baseFontSize, float $maxAllowedWidth): int
    {
        $trimmed = trim($name);
        if ($trimmed === '' || $baseFontSize <= 12) {
            return $baseFontSize;
        }

        $chars = preg_split('//u', $trimmed, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $totalEm = 0.0;
        foreach ($chars as $char) {
            if (preg_match('/[mwMW]/u', $char)) {
                $totalEm += 0.88;
            } elseif (preg_match('/[A-Z]/u', $char)) {
                $totalEm += 0.72;
            } elseif (preg_match('/[ijlIt1.,;:!\s]/u', $char)) {
                $totalEm += 0.32;
            } elseif (preg_match('/[fr]/u', $char)) {
                $totalEm += 0.42;
            } else {
                $totalEm += 0.56;
            }
        }

        $estimatedWidth = $totalEm * $baseFontSize;

        if ($estimatedWidth > $maxAllowedWidth && $estimatedWidth > 0) {
            $scaleFactor = $maxAllowedWidth / $estimatedWidth;

            return max(14, (int) floor($baseFontSize * $scaleFactor));
        }

        return $baseFontSize;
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
        $event->certificate_name_offset_x = (int) ($validated['certificate_name_offset_x'] ?? $event->certificate_name_offset_x ?? 50);
        $event->certificate_name_font_size = (int) $validated['certificate_name_font_size'];
        if (! empty($validated['certificate_size'])) {
            $event->certificate_size = $validated['certificate_size'];
        }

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

        if ($request->filled('redirect_to')) {
            return redirect($request->input('redirect_to'))->with('toast_success', 'Certificate template saved.');
        }

        return redirect()
            ->route('organization.events.certificate.edit', $event)
            ->with('toast_success', 'Certificate template saved.');
    }
}
