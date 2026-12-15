<?php

namespace App\Support;

use App\Mail\EventVerificationDecidedMail;
use App\Mail\EventVerificationSubmittedMail;
use App\Models\Admin;
use App\Models\Event;
use App\Models\EventVerificationReview;
use App\Models\Organization;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Apply the approval workflow independently of an event's publication lifecycle.
 *
 * Form Requests validate proposal/schedule input; controllers persist returned
 * attributes, record reviews, and send mail. Storage and SMTP are external side
 * effects and are not rolled back with database writes.
 */
class EventVerification
{
    public const NOT_SUBMITTED = 'not_submitted';

    public const PENDING = 'pending';

    public const FOR_REVISION = 'for_revision';

    public const VERIFIED = 'verified';

    public const REJECTED = 'rejected';

    /**
     * @var list<string>
     */
    public const STATUSES = [
        self::NOT_SUBMITTED,
        self::PENDING,
        self::FOR_REVISION,
        self::VERIFIED,
        self::REJECTED,
    ];

    /**
     * @var list<string>
     */
    public const MATERIAL_FIELDS = [
        'venue',
        'location_url',
        'start_datetime',
        'end_datetime',
        'schedule_mode',
        'schedule_days',
    ];

    /** Only verified, non-draft/non-cancelled events reserve venue time. */
    public static function occupiesVenue(Event $event): bool
    {
        return $event->verification_status === self::VERIFIED
            && in_array($event->status, ['published', 'ongoing', 'completed'], true);
    }

    /**
     * Compare supplied venue/schedule fields, ignoring absent keys.
     *
     * Text comparisons normalize case/whitespace; dates compare instants and
     * specific-day schedules compare their ordered payloads.
     *
     * @param  array<string, mixed>  $incoming  Validated or prepared event fields.
     */
    public static function materialFieldsChanged(Event $event, array $incoming): bool
    {
        foreach (['venue', 'location_url', 'schedule_mode'] as $field) {
            if (! array_key_exists($field, $incoming)) {
                continue;
            }

            if (self::normalizeText($event->getAttribute($field)) !== self::normalizeText($incoming[$field])) {
                return true;
            }
        }

        foreach (['start_datetime', 'end_datetime'] as $field) {
            if (! array_key_exists($field, $incoming)) {
                continue;
            }

            $current = $event->getAttribute($field);
            $next = $incoming[$field];
            if ($current === null && ($next === null || $next === '')) {
                continue;
            }

            if ($current === null || $next === null || $next === '') {
                return true;
            }

            if (! Carbon::parse($current)->equalTo(Carbon::parse($next))) {
                return true;
            }
        }

        if (array_key_exists('schedule_days', $incoming)) {
            $currentDays = $event->scheduleDaysPayload();
            $nextDays = is_array($incoming['schedule_days']) ? $incoming['schedule_days'] : [];
            if (json_encode($currentDays) !== json_encode(array_values($nextDays))) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return array<string, mixed>
     */
    public static function rules(?Event $event = null): array
    {
        return [
            'submit_for_verification' => ['sometimes', 'boolean'],
            'proposal' => [
                'nullable',
                'file',
                'mimes:pdf',
                'max:20480',
                Rule::requiredIf(fn () => request()->boolean('submit_for_verification') && blank($event?->proposal_path)),
            ],
        ];
    }

    public static function guardVenue(Validator $validator, FormRequest $request): void
    {
        if ($validator->errors()->has('venue') || $validator->errors()->has('start_datetime') || $validator->errors()->has('end_datetime')) {
            return;
        }

        $event = $request->route('event');
        $event = $event instanceof Event ? $event : null;
        $material = $event !== null && self::materialFieldsChanged($event, $request->all());

        if (! self::shouldValidateVenue($event, $request->boolean('is_published'), $material)) {
            return;
        }

        $conflict = EventSchedule::venueConflict($request, $event?->id);

        if ($conflict['has_conflict']) {
            $validator->errors()->add('venue', $conflict['message']);
        }
    }

    /**
     * Reserve conflict checks for unchanged, already verified schedules.
     *
     * New/materially changed submissions are checked again when an administrator
     * verifies them rather than reserving a venue while approval is pending.
     */
    public static function shouldValidateVenue(?Event $event, bool $wantsPublish, bool $materialChange): bool
    {
        if ($event === null || $event->verification_status !== self::VERIFIED || $materialChange) {
            return false;
        }

        if ($wantsPublish) {
            return true;
        }

        return in_array($event->status, ['published', 'ongoing', 'completed'], true);
    }

    /**
     * Derive writable publication/verification attributes without persisting.
     *
     * Submission forces draft/pending. Material edits invalidate pending approval
     * and verified draft/published approval. Active non-concluded events reject
     * material edits; concluded-event rescheduling follows the controller path.
     * Organizations cannot supply approval fields or publish an unverified event.
     *
     * @param  array<string, mixed>  $data  Prepared model attributes.
     * @param  array<string, mixed>  $validated  Input containing publication intent.
     * @param  bool  $submitting  Whether this save explicitly submits for review.
     * @return array<string, mixed> Attributes for the caller to persist.
     *
     * @throws ValidationException When publication or an active schedule edit is forbidden.
     */
    public static function applyOrganizationSave(array $data, array $validated, ?Event $event, bool $submitting): array
    {
        $data = EventPersistence::withOrganizationPublicationStatus($data, $validated, $event);
        unset($data['proposal'], $data['submit_for_verification'], $data['verification_status'], $data['proposal_path']);

        $material = $event !== null && self::materialFieldsChanged($event, $data);

        if ($event !== null && $material && in_array($event->status, ['ongoing', 'completed'], true) && ! $event->hasConcluded()) {
            throw ValidationException::withMessages([
                'venue' => 'Schedule and venue cannot change while the event is ongoing.',
            ]);
        }

        if ($submitting) {
            $data['status'] = 'draft';
            $data['verification_status'] = self::PENDING;

            return $data;
        }

        if ($event !== null && $event->verification_status === self::VERIFIED && $material && in_array($event->status, ['draft', 'published'], true)) {
            $data['status'] = 'draft';
            $data['verification_status'] = self::NOT_SUBMITTED;
        } elseif ($event !== null && $event->verification_status === self::PENDING && $material) {
            $data['verification_status'] = self::NOT_SUBMITTED;
            $data['status'] = 'draft';
        }

        $willBeVerified = ($data['verification_status'] ?? $event?->verification_status ?? self::NOT_SUBMITTED) === self::VERIFIED;
        $wantsPublish = ($data['status'] ?? null) === 'published';

        if ($wantsPublish && ! $willBeVerified) {
            throw ValidationException::withMessages([
                'is_published' => 'Only verified events can be published.',
            ]);
        }

        return $data;
    }

    /**
     * Store a validated proposal on the private disk, then remove its predecessor.
     *
     * Requires a proposal upload. Returns a disk-relative key; the caller saves
     * it on the event. Filesystem changes cannot participate in a DB rollback.
     */
    public static function storeProposal(Request $request, ?Event $event = null): string
    {
        $path = $request->file('proposal')->store('event-proposals', 'private');

        if ($event?->proposal_path) {
            Storage::disk('private')->delete($event->proposal_path);
        }

        return $path;
    }

    /**
     * Append a review with a snapshot of the acting account's name and proposal key.
     *
     * This writes history only; it does not change event state or send mail.
     */
    public static function record(
        Event $event,
        string $action,
        ?string $remarks,
        string $proposalPath,
        Admin|Organization $actor,
    ): EventVerificationReview {
        return $event->verificationReviews()->create([
            'action' => $action,
            'remarks' => $remarks,
            'proposal_path' => $proposalPath,
            'actor_type' => $actor::class,
            'actor_id' => $actor->getKey(),
            'actor_name' => (string) $actor->name,
        ]);
    }

    /**
     * Send submission mail synchronously to administrators with email addresses.
     *
     * Transport failures propagate after any earlier event/history persistence.
     */
    public static function notifyAdminsOfSubmission(Event $event): void
    {
        $event->loadMissing('organization');

        Admin::query()->orderBy('id')->each(function (Admin $admin) use ($event): void {
            if ($admin->email) {
                Mail::to($admin->email)->send(new EventVerificationSubmittedMail($event));
            }
        });
    }

    /** Send decision mail synchronously when the owning organization has an email. */
    public static function notifyOrganizationOfDecision(Event $event, string $decision, ?string $remarks): void
    {
        $event->loadMissing('organization');
        $email = $event->organization?->email;

        if ($email) {
            Mail::to($email)->send(new EventVerificationDecidedMail($event, $decision, $remarks));
        }
    }

    /**
     * Recheck the proposed schedule against reservations before approval.
     *
     * @throws ValidationException When a verified event occupies the venue.
     */
    public static function assertVenueAvailable(Event $event): void
    {
        $conflict = app(EventVenueConflictValidator::class)->check(
            $event->venue,
            $event->start_datetime,
            $event->end_datetime,
            $event->id,
            $event->schedule_mode === 'specific_days' ? $event->scheduleDaysPayload() : null,
        );

        if ($conflict['has_conflict']) {
            throw ValidationException::withMessages([
                'venue' => $conflict['message'] ?? 'This venue is already booked for the selected schedule.',
            ]);
        }
    }

    private static function normalizeText(mixed $value): string
    {
        return mb_strtolower(trim((string) ($value ?? '')));
    }
}
