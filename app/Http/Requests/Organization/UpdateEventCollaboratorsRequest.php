<?php

namespace App\Http\Requests\Organization;

use App\Models\Event;
use App\Support\EventCollaboration;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Validate approved collaborator identities and supported duty grants.
 *
 * Owning-organization/event-management authorization is separate from the data
 * rules; an officer's effective grants are intersected again on later actions.
 */
class UpdateEventCollaboratorsRequest extends FormRequest
{
    public function authorize(): bool
    {
        $event = $this->route('event');
        $context = app(OrganizationContext::class);

        return $event instanceof Event && $context->organizationOrNull()?->id === $event->organization_id && $context->hasDuty(OfficerDuties::EVENTS);
    }

    public function rules(): array
    {
        return [
            'collaborator_ids' => ['present', 'array', 'max:20'],
            'collaborator_ids.*' => ['integer', 'distinct', Rule::notIn([$this->route('event')->organization_id]), Rule::exists('organizations', 'id')->where('status', 'approved')],
            ...EventCollaboration::rules(),
        ];
    }

    public function after(): array
    {
        return [fn (Validator $validator) => EventCollaboration::validateAssignments($this, $validator)];
    }
}
