<?php

namespace App\Http\Requests\Organization;

use App\Models\Event;
use App\Models\Organization;
use App\Support\OrganizationContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Validator;

/**
 * Authorize owner-only event deletion and validate the acting account's password.
 *
 * The managed organization can differ from the real student officer identity;
 * EventPolicy ownership is necessary but does not replace this confirmation.
 */
class DeleteEventRequest extends FormRequest
{
    /**
     * Only the organization that owns the event may delete it.
     */
    public function authorize(): bool
    {
        $event = $this->route('event');
        $organization = app(OrganizationContext::class)->organizationOrNull();

        return $event instanceof Event
            && $organization instanceof Organization
            && Gate::forUser($organization)->allows('delete', $event);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'password' => ['required', 'string'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $actor = app(OrganizationContext::class)->actor();
            $hashed = $actor->getAttribute('password');

            if (! is_string($hashed) || $hashed === '' || ! Hash::check($this->string('password')->toString(), $hashed)) {
                $validator->errors()->add('password', 'The password is incorrect.');
            }
        });
    }
}
