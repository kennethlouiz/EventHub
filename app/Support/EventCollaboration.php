<?php

namespace App\Support;

use App\Models\Event;
use App\Models\Organization;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Combine event-level organization grants with the acting officer's workspace duties.
 *
 * Event ownership grants the organization every event duty, but student officers
 * still need their own matching grant. Receipt design is reserved for organization
 * accounts, and collaborator assignment remains with the owning organization.
 */
class EventCollaboration
{
    public const RECEIPTS = 'receipt_templates';

    /** @return list<string> Officer duties plus the organization-only receipt-template duty. */
    public static function all(): array
    {
        return [...OfficerDuties::ALL, self::RECEIPTS];
    }

    /** @return list<string> Recognized, unique grants decoded from an array or JSON value. */
    public static function sanitize(mixed $duties): array
    {
        if (is_string($duties)) {
            $duties = json_decode($duties, true);
        }

        return is_array($duties) ? array_values(array_unique(array_filter($duties, fn (mixed $duty): bool => is_string($duty) && in_array($duty, self::all(), true)))) : [];
    }

    /** @return list<array{id: string, label: string, description: string}> */
    public static function options(): array
    {
        $options = OfficerDuties::options();
        foreach ($options as &$option) {
            if ($option['id'] === OfficerDuties::EVENTS) {
                $option['description'] = 'Edit this event details and schedule. Ownership and collaborator management remain with the creator.';
            }
        }
        unset($option);

        return [...$options, ['id' => self::RECEIPTS, 'label' => 'Receipt Template', 'description' => 'Configure this event receipt design using an organization account.']];
    }

    /**
     * Map event tools to grants; collaborator routes defer to ownership authorization
     * rather than being treated as general event-edit routes.
     */
    public static function forRoute(?string $name): ?string
    {
        if (str_starts_with($name ?? '', 'organization.events.receipt-template')) {
            return self::RECEIPTS;
        }
        if (str_starts_with($name ?? '', 'organization.events.collaborators')) {
            return null;
        }

        return OfficerDuties::forRoute($name);
    }

    /** @return list<string> */
    public static function grants(Event $event, Organization $organization): array
    {
        if ($event->organization_id === $organization->id) {
            return self::all();
        }

        return self::sanitize($event->collaborators()->whereKey($organization->id)->first()?->pivot?->duties);
    }

    /** Require both the workspace organization's event grant and the actor's allowed duty. */
    public static function allows(Event $event, string $duty): bool
    {
        $context = app(OrganizationContext::class);
        $organization = $context->organizationOrNull();
        if ($organization === null || ! in_array($duty, self::grants($event, $organization), true)) {
            return false;
        }

        return $duty === self::RECEIPTS ? ! $context->isOfficerWorkspace() : $context->hasDuty($duty);
    }

    public static function authorize(Event $event, string $duty): void
    {
        abort_unless(self::allows($event, $duty), 403, 'Your organization or officer account is not assigned this event duty.');
    }

    /** Decode multipart JSON assignment fields in place before Form Request validation. */
    public static function prepare(Request $request): void
    {
        foreach (['collaborator_ids', 'collaborator_duties'] as $key) {
            $value = $request->input($key);
            if (is_string($value)) {
                $decoded = json_decode($value, true);
                if (is_array($decoded)) {
                    $request->merge([$key => $decoded]);
                }
            }
        }
    }

    /** @return array<string, mixed> */
    public static function rules(): array
    {
        return [
            'collaborator_duties' => ['sometimes', 'array', 'max:20'],
            'collaborator_duties.*' => ['array', 'min:1', 'max:11'],
            'collaborator_duties.*.*' => ['string', Rule::in(self::all())],
        ];
    }

    /**
     * Add assignment consistency errors, or abort when a collaborator changes ownership grants.
     *
     * Existing collaborators may retain omitted grants; newly selected organizations
     * must supply them. Non-owners can submit unchanged assignments but cannot add,
     * remove, or alter organizations' duties. This supplements the field-level rules.
     */
    public static function validateAssignments(Request $request, Validator $validator): void
    {
        if (! $request->exists('collaborator_ids') && ! $request->exists('collaborator_duties')) {
            return;
        }
        $event = $request->route('event');
        $organization = app(OrganizationContext::class)->organization();
        $existing = $event instanceof Event ? $event->collaborators()->get()->keyBy('id') : collect();
        $ids = $request->input('collaborator_ids', $existing->keys()->all());
        $map = $request->input('collaborator_duties', []);
        if (! is_array($ids) || ! is_array($map)) {
            return;
        }
        $ids = array_map('intval', array_filter($ids, 'is_scalar'));
        if ($event instanceof Event && $event->organization_id !== $organization->id) {
            $before = $existing->keys()->map(fn ($id): int => (int) $id)->sort()->values()->all();
            $after = collect($ids)->sort()->values()->all();
            abort_if($before !== $after, 403, 'Only the owning organization can manage collaborators.');
            foreach ($map as $id => $duties) {
                $old = self::sanitize($existing->get((int) $id)?->pivot?->duties);
                abort_if(collect($old)->sort()->values()->all() !== collect(self::sanitize($duties))->sort()->values()->all(), 403, 'Only the owning organization can assign collaborator duties.');
            }

            return;
        }
        foreach ($map as $id => $duties) {
            if ((string) (int) $id !== (string) $id || ! in_array((int) $id, $ids, true)) {
                $validator->errors()->add('collaborator_duties', 'Duties must belong to a selected collaborating organization.');
            }
        }
        foreach ($ids as $id) {
            if (! array_key_exists($id, $map) && ! $existing->has($id)) {
                $validator->errors()->add('collaborator_duties.'.$id, 'Choose at least one duty for this organization.');
            }
        }
    }

    /**
     * Persist owner-submitted assignments, preserving omitted existing duties.
     * No fields means no change; non-owner calls are ignored. Sync removes unselected
     * collaborators and clears the loaded relation. Transaction scope belongs to the caller.
     *
     * @param  array<string, mixed>  $validated
     */
    public static function sync(Event $event, array $validated): void
    {
        if (! array_key_exists('collaborator_ids', $validated) && ! array_key_exists('collaborator_duties', $validated)) {
            return;
        }
        if ($event->organization_id !== app(OrganizationContext::class)->organization()->id) {
            return;
        }
        $existing = $event->collaborators()->get()->keyBy('id');
        $assignments = [];
        foreach ($validated['collaborator_ids'] ?? $existing->keys()->all() as $id) {
            $duties = self::sanitize($validated['collaborator_duties'][$id] ?? $existing->get((int) $id)?->pivot?->duties);
            $assignments[$id] = ['duties' => json_encode($duties, JSON_THROW_ON_ERROR)];
        }
        $event->collaborators()->sync($assignments);
        $event->unsetRelation('collaborators');
    }

    /**
     * Enforce the boundary between event editing and competition management on shared forms.
     *
     * Without event-edit permission, compare a filled clone and normalized schedule
     * against persisted values, rejecting detail or banner changes. Without competition
     * permission, reject changed competition settings and submitted competition payloads.
     * The clone is used only for comparison; this method does not persist the event.
     *
     * @param  array<string, mixed>  $validated
     */
    public static function authorizeCompetitionChanges(Event $event, array $validated, Request $request): void
    {
        $competitionFields = ['competition_kind', 'competition_ruleset', 'overall_scoring_mode', 'games_start_date'];
        if (! self::allows($event, OfficerDuties::EVENTS)) {
            $attributes = EventPersistence::withOrganizationPublicationStatus(EventPersistence::eventAttributes($validated), $validated, $event);
            foreach ([...$competitionFields, 'declared_teams', 'schedule_days'] as $key) {
                unset($attributes[$key]);
            }
            foreach ($attributes as $key => $value) {
                if (($value === null || $value === []) && ($event->getAttribute($key) === null || $event->getAttribute($key) === [])) {
                    unset($attributes[$key]);
                }
            }
            $candidate = clone $event;
            $candidate->fill($attributes);
            abort_if($candidate->isDirty() || $request->hasFile('banner_image'), 403, 'Edit Event is required to change event details or schedule.');
            if ($request->exists('schedule_days')) {
                $normalize = fn (array $days): array => array_map(fn (array $day): array => [
                    'date' => substr($day['date'] ?? '', 0, 10),
                    'start_time' => substr($day['start_time'] ?? '', 0, 5),
                    'end_time' => substr($day['end_time'] ?? '', 0, 5),
                ], $days);
                abort_if($normalize($request->input('schedule_days', [])) !== $normalize($event->scheduleDaysPayload()), 403, 'Edit Event is required to change the schedule.');
            }
        }
        if (! self::allows($event, OfficerDuties::SPORTS)) {
            foreach ($competitionFields as $key) {
                $current = $key === 'games_start_date' ? $event->games_start_date?->format('Y-m-d') : $event->getAttribute($key);
                abort_if(array_key_exists($key, $validated) && $validated[$key] != $current, 403, 'Competition Management is required to change competition settings.');
            }
            foreach ([...EventCompetitionSections::sportRequestKeys(), ...EventCompetitionSections::culturalRequestKeys(), 'selected_sports', 'selected_culturals', 'enforce_template_selection', 'declared_teams'] as $key) {
                abort_if($request->exists($key), 403, 'Competition Management is required to submit competition configuration.');
            }
        }
    }
}
