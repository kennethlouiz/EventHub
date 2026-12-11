<?php

namespace App\Http\Resources;

use App\Http\Requests\Organization\StoreEventRequest;
use App\Models\Event;
use App\Support\AppDateTime;
use App\Support\CourseCatalog;
use App\Support\Departments;
use App\Support\EventCollaboration;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use App\Support\PublicStoragePath;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Event payload shared across public/student and managed-organization views.
 *
 * Organization-only access fields are omitted outside authorized internal
 * routes. Relations use conditional serialization, so absent, null and empty
 * values are not interchangeable. Schedule strings use AppDateTime wall clocks;
 * stored public image keys become delivery URLs here.
 *
 * @mixin Event
 */
class EventResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $context = app(OrganizationContext::class);
        $organization = $context->organizationOrNull();
        $internal = str_starts_with($request->route()?->getName() ?? '', 'organization.') && $organization !== null && $this->resource->isManagedBy($organization);
        $grants = $internal ? EventCollaboration::grants($this->resource, $organization) : [];
        $effective = $context->isOfficerWorkspace() ? array_values(array_intersect($grants, $context->duties())) : $grants;

        return [
            'event_access' => $this->when($internal, [
                'duties' => $grants, 'effective_duties' => $effective,
                'is_owner' => $organization?->id === $this->organization_id,
                'can_manage_collaborators' => $organization?->id === $this->organization_id && $context->hasDuty(OfficerDuties::EVENTS),
            ]),
            'collaborator_duties' => $this->when($internal, fn () => $this->resource->collaborators->mapWithKeys(fn ($collaborator) => [$collaborator->id => EventCollaboration::sanitize($collaborator->pivot->duties)])->all()),
            'id' => $this->id,
            'share_url' => route('events.public.show', ['event' => $this->share_slug]),
            'public_results_url' => $this->whenNotNull($this->publicCompetitionResultsUrl()),
            'organization_id' => $this->organization_id,
            'title' => $this->title,
            'description' => $this->description,
            'banner_image' => PublicStoragePath::toUrl($this->banner_image),
            'category' => $this->category,
            'competition_kind' => $this->competition_kind,
            'competition_ruleset' => $this->competition_ruleset,
            'overall_scoring_mode' => $this->overall_scoring_mode,
            'category_label' => $this->category === 'competition' && $this->competition_kind
                ? (StoreEventRequest::COMPETITION_KIND_LABELS[$this->competition_kind] ?? 'Competition')
                : ucfirst($this->category),
            'venue' => $this->venue,
            'location_url' => $this->location_url,
            'schedule_mode' => $this->schedule_mode ?? 'continuous',
            'schedule_days' => $this->scheduleDaysPayload(),
            'is_schedule_active' => $this->containsScheduleWindow(now(), now()),
            'next_schedule_start' => AppDateTime::toAppString($this->nextScheduleStart()),
            'schedule_description' => $this->scheduleDescription(),
            'start_datetime' => AppDateTime::toAppString($this->start_datetime),
            'end_datetime' => AppDateTime::toAppString($this->end_datetime),
            'games_start_date' => $this->games_start_date?->format('Y-m-d'),
            'effective_games_start_date' => $this->effectiveGamesStartDate()?->format('Y-m-d'),
            'registration_deadline' => AppDateTime::toAppString($this->registration_deadline),
            'accepts_registrations' => (bool) ($this->accepts_registrations ?? true),
            'registration_closed' => ! ($this->accepts_registrations ?? true) || ($this->registration_deadline !== null && $this->registration_deadline->isPast()),
            'max_participants' => $this->max_participants,
            'status' => $this->status,
            'verification_status' => $this->verification_status,
            'has_proposal' => $this->proposal_path !== null,
            'verification_remarks' => $this->whenLoaded('latestVerificationReview', fn () => $this->latestVerificationReview?->remarks),
            'is_featured' => (bool) $this->is_featured,
            'attendance_required' => (bool) $this->attendance_required,
            'fee' => $this->fee !== null ? (float) $this->fee : null,
            'fee_exempted_departments' => $this->fee_exempted_departments ?? [],
            'fee_exempted_department_labels' => Departments::labelsFor($this->fee_exempted_departments ?? []),
            'fee_exempted_programs' => $this->fee_exempted_programs ?? [],
            'fee_exempted_program_labels' => $this->feeExemptedProgramLabels(),
            'is_fee_exempt' => $this->when(isset($this->is_fee_exempt), fn () => (bool) $this->is_fee_exempt),
            'effective_fee' => $this->when(isset($this->effective_fee), fn () => (float) $this->effective_fee),
            'allowed_departments' => $this->allowed_departments ?? [],
            'allowed_department_labels' => Departments::labelsFor($this->allowed_departments ?? []),
            'allowed_programs' => $this->allowed_programs ?? [],
            'allowed_program_labels' => $this->allowedProgramLabels(),
            'eligibility_departments' => $this->eligibilityDepartments(),
            'is_open_to_all_departments' => $this->isOpenToAllDepartments(),
            'can_register' => $this->when(isset($this->can_register), fn () => (bool) $this->can_register),
            'registration_blocked_reason' => $this->when(isset($this->registration_blocked_reason), fn () => $this->registration_blocked_reason),
            'is_sport_event' => $this->relationLoaded('sportEvents')
                ? $this->sportEvents->isNotEmpty()
                : ($this->relationLoaded('sportEvent')
                    ? $this->sportEvent !== null
                    : $this->sportEvents()->exists()),
            'sport_event' => $this->when(
                $this->relationLoaded('sportEvents') || $this->relationLoaded('sportEvent'),
                function () {
                    $sport = $this->relationLoaded('sportEvents')
                        ? $this->sportEvents->first()
                        : $this->sportEvent;

                    return $sport ? new SportEventResource($sport) : null;
                },
            ),
            'sport_events' => $this->whenLoaded(
                'sportEvents',
                fn () => SportEventResource::collection($this->sportEvents)->resolve(),
            ),
            'cultural_event' => $this->when(
                $this->relationLoaded('culturalEvents') || $this->relationLoaded('culturalEvent'),
                function () {
                    $cultural = $this->relationLoaded('culturalEvents')
                        ? $this->culturalEvents->first()
                        : $this->culturalEvent;

                    return $cultural ? new CulturalEventResource($cultural) : null;
                },
            ),
            'cultural_events' => $this->whenLoaded(
                'culturalEvents',
                fn () => CulturalEventResource::collection($this->culturalEvents)->resolve(),
            ),
            'registration_sections' => $this->whenLoaded(
                'registrationSections',
                fn () => FormSectionResource::collection($this->registrationSections)->resolve(),
            ),
            'registration_questions' => $this->whenLoaded(
                'registrationQuestions',
                fn () => RegistrationQuestionResource::collection($this->registrationQuestions)->resolve(),
            ),
            'announcements' => $this->whenLoaded(
                'announcements',
                fn () => AnnouncementResource::collection($this->announcements)->resolve(),
            ),
            'has_registration_questions' => $this->when(
                $this->relationLoaded('registrationQuestions'),
                fn () => $this->registrationQuestions->isNotEmpty(),
            ),
            'organization' => $this->whenLoaded(
                'organization',
                fn () => $this->organization ? (new OrganizationResource($this->organization))->resolve() : null,
            ),
            'collaborators' => $this->whenLoaded(
                'collaborators',
                fn () => OrganizationResource::collection($this->collaborators)->resolve(),
            ),
            'registrations_count' => $this->whenCounted('registrations'),
            'attendances_count' => $this->whenCounted('attendances'),
            'is_registered' => $this->when(isset($this->is_registered), fn () => (bool) $this->is_registered),
            'registration_status' => $this->when(isset($this->registration_status), fn () => $this->registration_status),
            'browse_group' => $this->when(isset($this->browse_group), fn () => $this->browse_group),
            'has_attended' => $this->when(isset($this->has_attended), fn () => (bool) $this->has_attended),
            'is_evaluated' => $this->when(isset($this->is_evaluated), fn () => (bool) $this->is_evaluated),
            'has_certificate' => $this->when(isset($this->has_certificate), fn () => (bool) $this->has_certificate),
            'has_pending_evaluation' => $this->when(isset($this->has_pending_evaluation), fn () => (bool) $this->has_pending_evaluation),
            'my_status' => $this->when(isset($this->my_status), fn () => $this->my_status),
            'attendance_sessions' => $this->whenLoaded(
                'attendanceSessions',
                fn () => AttendanceSessionResource::collection($this->attendanceSessions)->resolve(),
            ),
            'open_attendance_session' => $this->when(
                $this->relationLoaded('openAttendanceSession'),
                fn () => $this->openAttendanceSession
                    ? (new AttendanceSessionResource($this->openAttendanceSession))->resolve()
                    : null,
            ),
            'certificate_template' => PublicStoragePath::toUrl($this->certificate_template),
            'certificate_name_offset_y' => (int) ($this->certificate_name_offset_y ?? 48),
            'certificate_name_offset_x' => (int) ($this->certificate_name_offset_x ?? 50),
            'certificate_name_font_size' => (int) ($this->certificate_name_font_size ?? 48),
            'certificate_name_font_family' => $this->certificate_name_font_family ?? 'serif',
            'certificate_body_font_family' => $this->certificate_body_font_family ?? 'serif',
            'certificate_size' => $this->certificate_size ?? 'a4_landscape',
            'archived_at' => AppDateTime::toAppString($this->archived_at),
            'is_archived' => $this->isArchived(),
            'created_at' => optional($this->created_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
            'last_actor' => $this->lastActorPayload(),
        ];
    }

    /** @return list<array{code: string, label: string, programs: list<array{code: string, name: string}>}> */
    private function eligibilityDepartments(): array
    {
        if ($this->isOpenToAllDepartments()) {
            return [];
        }

        $programsByDepartment = CourseCatalog::programsByDepartmentCode();
        $allowedPrograms = $this->allowed_programs ?? [];

        return array_values(array_map(fn (string $code): array => [
            'code' => $code,
            'label' => Departments::label($code),
            'programs' => array_values(array_filter(
                $programsByDepartment[$code] ?? [],
                fn (array $program): bool => in_array($program['code'], $allowedPrograms, true),
            )),
        ], array_values(array_unique($this->allowed_departments ?? []))));
    }
}
