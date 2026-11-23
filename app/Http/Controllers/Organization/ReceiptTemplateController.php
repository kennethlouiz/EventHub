<?php

namespace App\Http\Controllers\Organization;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\UpdateReceiptTemplateRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Organization;
use App\Services\ReceiptService;
use App\Support\OrganizationContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ReceiptTemplateController extends Controller
{
    public function edit(Request $request, Event $event): Response
    {
        /** @var Organization $organization */
        $organization = $request->user('organization');
        Gate::forUser($organization)->authorize('update', $event);
        $event->load(['organization', 'collaborators', 'sportEvents', 'culturalEvents'])
            ->loadCount(['registrations', 'attendances']);

        return Inertia::render('organization/receipt-template', [
            'event' => new EventResource($event),
            'mode' => $event->receipt_template_mode ?? 'default',
            'template' => ReceiptService::templatePayload($event->receipt_template),
            'defaultFields' => ReceiptService::defaultFields(),
            'organizationName' => $event->organization->name,
            'previewPaidAt' => now()->toIso8601String(),
        ]);
    }

    public function update(UpdateReceiptTemplateRequest $request, Event $event): RedirectResponse
    {
        app(OrganizationContext::class)->stamp($event);
        $mode = $request->validated('mode');
        if ($mode !== 'custom') {
            $event->update(['receipt_template_mode' => $mode]);

            $message = $mode === 'goods'
                ? 'The Goods Receipt layout will be used for new payments for this event.'
                : 'The default receipt will be used for new payments for this event.';

            return back()->with('toast_success', $message);
        }

        $template = $event->receipt_template ?? [];
        if ($request->hasFile('image')) {
            $image = $request->file('image');
            [$width, $height] = getimagesize($image->getPathname());
            $template = [
                'image_path' => $image->store('receipt-templates/events/'.$event->id, 'public'),
                'width' => $width,
                'height' => $height,
            ];
        }

        $template['fields'] = collect($request->validated('fields'))->map(fn (array $field): array => [
            'enabled' => (bool) ($field['enabled'] ?? true),
            'x' => (float) $field['x'], 'y' => (float) $field['y'], 'width' => (float) $field['width'],
            'font_size' => (int) $field['font_size'], 'color' => $field['color'], 'align' => $field['align'],
        ])->all();
        $template['updated_at'] = now()->toIso8601String();
        $event->update(['receipt_template_mode' => 'custom', 'receipt_template' => $template]);

        return back()->with('toast_success', 'Receipt template saved for new payments for this event.');
    }
}
