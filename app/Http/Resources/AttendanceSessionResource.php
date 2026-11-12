<?php

namespace App\Http\Resources;

use App\Models\AttendanceSession;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin AttendanceSession
 */
class AttendanceSessionResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $hasStarted = $this->hasStarted();
        $error = $this->availabilityError();

        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'name' => $this->name,
            'status' => $this->status,
            'session_date' => $this->effectiveDate()?->format('Y-m-d'),
            'schedule_label' => $this->formattedSchedule(),
            'display_name' => $this->displayName(),
            'start_time' => $this->normalizedStartTime(),
            'end_time' => $this->normalizedEndTime(),
            'timeframe_label' => $this->formattedTimeframe(),
            'scheduled_start_at' => $this->scheduledStartAt()?->toIso8601String(),
            'has_started' => $hasStarted,
            'is_available' => $error === null,
            'opening_blocked_reason' => $error['message'] ?? null,
            'opened_at' => optional($this->opened_at)->toIso8601String(),
            'closed_at' => optional($this->closed_at)->toIso8601String(),
            'sort_order' => $this->sort_order,
            'is_system' => (bool) $this->is_system,
            'attendances_count' => $this->whenCounted('attendances'),
            'has_checked_in' => $this->when(isset($this->has_checked_in), fn () => (bool) $this->has_checked_in),
            'attendance_status' => $this->when(isset($this->has_checked_in), fn () => $this->student_attendance_status),
            'created_at' => optional($this->created_at)->toIso8601String(),
            'updated_at' => optional($this->updated_at)->toIso8601String(),
            'last_actor' => $this->lastActorPayload(),
        ];
    }
}
