<?php

namespace App\Http\Requests\Organization;

use App\Concerns\AuthorizesOrganizationTools;
use App\Models\Event;
use App\Models\SportEvent;
use App\Models\SportTeamMember;
use App\Support\CspcIntramuralsRules;
use App\Support\Departments;
use App\Support\IntramuralsParticipation;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreSportTeamRequest extends FormRequest
{
    use AuthorizesOrganizationTools;

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'competition_team_id' => ['nullable', 'integer', 'exists:competition_teams,id'],
            'name' => ['nullable', 'string', 'max:255'],
            'department' => ['nullable', 'string', Rule::in($this->eligibleDepartmentCodes())],
            'student_id' => ['nullable', 'integer', 'exists:students,id'],
            'student_ids' => ['nullable', 'array'],
            'student_ids.*' => ['integer', 'distinct', 'exists:students,id'],
            'player_names' => ['nullable', 'array'],
            'player_names.*' => ['string', 'max:255'],
            'player_lineup' => ['nullable', 'array'],
            'player_lineup.*.student_id' => ['nullable', 'integer', 'distinct', 'exists:students,id'],
            'player_lineup.*.name' => ['nullable', 'string', 'max:255'],
            'player_lineup.*.lineup_role' => ['nullable', 'string', Rule::in(['board_1', 'board_2', 'board_3', 'board_4', 'singles_a', 'singles_b', 'doubles'])],
            'logo' => ['nullable', 'image', 'mimes:png,jpg,jpeg,webp,svg', 'max:2048'],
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
                /** @var Event $event */
                $event = $this->route('event');

                if ($sportEvent->format === 'team') {
                    $name = trim((string) $this->input('name'));
                    $compId = $this->input('competition_team_id');

                    // If competition has declared teams, verify this team belongs to declared teams
                    if ($event->competitionTeams()->exists()) {
                        $declaredQuery = $event->competitionTeams();
                        $matchingDeclared = $compId
                            ? $declaredQuery->whereKey($compId)->first()
                            : $declaredQuery->where('name', $name)->first();

                        if (! $matchingDeclared) {
                            $validator->errors()->add(
                                'name',
                                "The team '{$name}' has not been declared for this competition. Please select from declared teams or declare it at the competition level first.",
                            );
                        } else {
                            $name = $matchingDeclared->name;
                        }
                    }

                    if ($name === '') {
                        $validator->errors()->add('name', 'The team name is required.');
                    }

                    // Prevent duplicate team in the same sport
                    $alreadyEntered = $sportEvent->teams()
                        ->where(function ($query) use ($name, $compId) {
                            if ($compId) {
                                $query->where('competition_team_id', $compId);
                            }
                            $query->orWhere('name', $name);
                        })
                        ->exists();

                    if ($alreadyEntered) {
                        $validator->errors()->add('name', "The team '{$name}' is already participating in this sport.");
                    }

                    $playerLineup = is_array($this->input('player_lineup'))
                        ? $this->input('player_lineup')
                        : [];

                    if ($playerLineup !== []) {
                        $studentIds = [];
                        $playerNames = [];
                        foreach ($playerLineup as $slot) {
                            if (! is_array($slot)) {
                                continue;
                            }
                            if (! empty($slot['student_id'])) {
                                $studentIds[] = (int) $slot['student_id'];
                            } elseif (trim((string) ($slot['name'] ?? '')) !== '' && strtoupper(trim((string) ($slot['name'] ?? ''))) !== 'TBD') {
                                $playerNames[] = trim((string) $slot['name']);
                            }
                        }
                    } else {
                        $studentIds = (array) $this->input('student_ids', []);
                        $studentIds = array_values(array_filter($studentIds, fn ($id) => ! empty($id)));

                        $playerNames = (array) $this->input('player_names', []);
                        $playerNames = array_values(array_filter(array_map('trim', $playerNames), fn ($p) => $p !== ''));
                    }

                    $totalPlayers = count($studentIds) + count($playerNames);

                    // Enforce official sport roster limits
                    $limits = CspcIntramuralsRules::getSportParticipantLimits($sportEvent->sport_type);
                    if ($totalPlayers > $limits['max_players']) {
                        $errorKey = ! empty($playerNames) ? 'player_names' : 'student_ids';
                        $validator->errors()->add(
                            $errorKey,
                            "The maximum number of players for {$sportEvent->sport_type} is {$limits['max_players']} (entered: {$totalPlayers}).",
                        );
                    }

                    if (! empty($studentIds)) {
                        $this->validateEventParticipationLimits($validator, $event, $studentIds);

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
                            ->whereHas('team', fn ($query) => $query->where('sport_event_id', $sportEvent->id))
                            ->pluck('student_id');

                        if ($assignedStudentIds->isNotEmpty()) {
                            $validator->errors()->add(
                                'student_ids',
                                'One or more selected students are already entered in this sport.',
                            );
                        }
                    }

                    return;
                }

                $studentId = $this->integer('student_id');
                $name = trim((string) $this->input('name'));

                if ($studentId === 0 && $name === '') {
                    $validator->errors()->add('name', 'Enter a participant name or select a registered student.');

                    return;
                }

                if ($event->competitionTeams()->exists()) {
                    $compId = $this->input('competition_team_id');
                    if (! $compId) {
                        $validator->errors()->add('competition_team_id', 'Please select a declared team for this participant.');
                    } else {
                        $isDeclared = $event->competitionTeams()->whereKey($compId)->exists();
                        if (! $isDeclared) {
                            $validator->errors()->add('competition_team_id', 'The selected team is not a declared team for this competition.');
                        }
                    }
                }

                if ($studentId > 0) {
                    $this->validateEventParticipationLimits($validator, $event, [$studentId]);

                    $isRegistered = $event->registrations()
                        ->active()
                        ->where('student_id', $studentId)
                        ->exists();

                    if (! $isRegistered) {
                        $validator->errors()->add('student_id', 'The selected student is not registered for this event.');
                    }

                    $isAlreadyEntered = SportTeamMember::query()
                        ->where('student_id', $studentId)
                        ->whereHas('team', fn ($query) => $query->where('sport_event_id', $sportEvent->id))
                        ->exists();

                    if ($isAlreadyEntered) {
                        $validator->errors()->add('student_id', 'This student is already entered in this sport.');
                    }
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

        return $event->allowed_departments ?: Departments::codes();
    }

    /**
     * @param  list<int>  $studentIds
     */
    private function validateEventParticipationLimits(
        Validator $validator,
        Event $event,
        array $studentIds,
    ): void {
        IntramuralsParticipation::validate($validator, $event, $studentIds);
    }
}
