<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportTeam;
use App\Models\SportTeamMember;
use App\Support\Departments;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateSportTeamRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['nullable', 'string', 'max:255'],
            'department' => ['nullable', 'string', Rule::in($this->eligibleDepartmentCodes())],
            'student_id' => ['nullable', 'integer', 'exists:students,id'],
            'student_ids' => ['nullable', 'array'],
            'student_ids.*' => ['integer', 'distinct', 'exists:students,id'],
            'logo' => ['nullable', 'image', 'mimes:png,jpg,jpeg,webp,svg', 'max:2048'],
            'remove_logo' => ['nullable', 'boolean'],
        ];
    }

    /**
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                /** @var SportEvent $sportEvent */
                $sportEvent = $this->route('sportEvent');

                if ($sportEvent->format === 'team') {
                    if (trim((string) $this->input('name')) === '') {
                        $validator->errors()->add('name', 'The team name is required.');
                    }

                    $studentIds = $this->input('student_ids', []);
                    if (! is_array($studentIds)) {
                        return;
                    }

                    /** @var Event $event */
                    $event = $this->route('event');
                    /** @var SportTeam $team */
                    $team = $this->route('team');
                    $registeredStudentIds = $event->registrations()
                        ->active()
                        ->whereIn('student_id', $studentIds)
                        ->pluck('student_id');

                    foreach (array_diff($studentIds, $registeredStudentIds->all()) as $studentId) {
                        $validator->errors()->add(
                            'student_ids',
                            "Student {$studentId} is not registered for this event.",
                        );
                    }

                    $assignedStudentIds = SportTeamMember::query()
                        ->whereIn('student_id', $studentIds)
                        ->where('sport_team_id', '!=', $team->id)
                        ->whereHas('team', fn ($query) => $query->where('sport_event_id', $sportEvent->id))
                        ->pluck('student_id');

                    if ($assignedStudentIds->isNotEmpty()) {
                        $validator->errors()->add(
                            'student_ids',
                            'One or more selected students are already entered in this sport.',
                        );
                    }

                    return;
                }

                $studentId = $this->integer('student_id');

                if ($studentId === 0) {
                    $validator->errors()->add('student_id', 'Select a registered student.');

                    return;
                }

                /** @var Event $event */
                $event = $this->route('event');
                /** @var SportTeam $team */
                $team = $this->route('team');

                if (! $event->registrations()->active()->where('student_id', $studentId)->exists()) {
                    $validator->errors()->add('student_id', 'The selected student is not registered for this event.');
                }

                $isAlreadyEntered = SportTeamMember::query()
                    ->where('student_id', $studentId)
                    ->where('sport_team_id', '!=', $team->id)
                    ->whereHas('team', fn ($query) => $query->where('sport_event_id', $sportEvent->id))
                    ->exists();

                if ($isAlreadyEntered) {
                    $validator->errors()->add('student_id', 'This student is already entered in this sport.');
                }
            },
        ];
    }

    /**
     * @return list<string>
     */
    private function eligibleDepartmentCodes(): array
    {
        /** @var Event $event */
        $event = $this->route('event');

        return $event->allowed_departments ?: Departments::CODES;
    }
}
