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

    public static function occupiesVenue(Event $event): bool
    {
        return $event->verification_status === self::VERIFIED
            && in_array($event->status, ['published', 'ongoing', 'completed'], true);
    }

    /**
     * @param  array<string, mixed>  $incoming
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
     * @param  array<string, mixed>  $data
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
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

    public static function storeProposal(Request $request, ?Event $event = null): string
    {
        $path = $request->file('proposal')->store('event-proposals', 'local');

        if ($event?->proposal_path) {
            Storage::disk('local')->delete($event->proposal_path);
        }

        return $path;
    }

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

    public static function notifyAdminsOfSubmission(Event $event): void
    {
        $event->loadMissing('organization');

        Admin::query()->orderBy('id')->each(function (Admin $admin) use ($event): void {
            if ($admin->email) {
                Mail::to($admin->email)->send(new EventVerificationSubmittedMail($event));
            }
        });
    }

    public static function notifyOrganizationOfDecision(Event $event, string $decision, ?string $remarks): void
    {
        $event->loadMissing('organization');
        $email = $event->organization?->email;

        if ($email) {
            Mail::to($email)->send(new EventVerificationDecidedMail($event, $decision, $remarks));
        }
    }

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
