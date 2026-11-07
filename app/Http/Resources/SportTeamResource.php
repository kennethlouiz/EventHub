<?php

namespace App\Http\Resources;

use App\Models\SportTeam;
use App\Support\PublicStoragePath;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin SportTeam
 */
class SportTeamResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'competition_team_id' => $this->competition_team_id,
            'competition_team' => $this->when(
                $this->competition_team_id !== null,
                function () {
                    $team = $this->relationLoaded('competitionTeam')
                        ? $this->competitionTeam
                        : $this->competitionTeam;

                    return $team ? [
                        'id' => $team->id,
                        'name' => $team->name,
                        'code' => $team->code,
                        'color' => $team->color,
                        'department' => $team->department,
                    ] : null;
                },
            ),
            'logo_url' => PublicStoragePath::toUrl($this->logo_path),
            'department' => $this->department,
            'seed' => $this->seed,
            'qualification_status' => $this->qualification_status,
            'members_count' => $this->when(
                isset($this->memberships_count) || $this->relationLoaded('memberships') || isset($this->students_count) || $this->relationLoaded('students'),
                function () {
                    if (isset($this->memberships_count)) {
                        return (int) $this->memberships_count;
                    }
                    if ($this->relationLoaded('memberships')) {
                        return $this->memberships->count();
                    }

                    return (int) ($this->students_count ?? $this->students->count());
                },
            ),
            'member_ids' => $this->when(
                $this->relationLoaded('memberships') || $this->relationLoaded('students'),
                function () {
                    if ($this->relationLoaded('memberships')) {
                        return $this->memberships->pluck('student_id')->filter()->values()->all();
                    }

                    return $this->students->pluck('id')->values()->all();
                },
            ),
            'member_names' => $this->when(
                $this->relationLoaded('memberships') || $this->relationLoaded('students'),
                function () {
                    if ($this->relationLoaded('memberships')) {
                        return $this->memberships->map(fn ($m) => $m->name ?: $m->student?->name)->filter()->values()->all();
                    }

                    return $this->students->pluck('name')->values()->all();
                },
            ),
            'players' => $this->when(
                $this->relationLoaded('memberships'),
                function () {
                    $roleOrder = [
                        'board_1' => 1,
                        'board_2' => 2,
                        'board_3' => 3,
                        'board_4' => 4,
                        'singles_a' => 1,
                        'doubles' => 2,
                        'singles_b' => 3,
                    ];

                    return $this->memberships
                        ->sortBy(fn ($m) => [$roleOrder[$m->lineup_role ?? ''] ?? 99, $m->id])
                        ->map(fn ($m) => [
                            'membership_id' => $m->id,
                            'id' => $m->student_id,
                            'name' => $m->name ?: $m->student?->name,
                            'avatar' => $m->student?->avatar,
                            'student_number' => $m->student?->student_number,
                            'is_account' => $m->student_id !== null,
                            'is_tbd' => $m->student_id === null && strtoupper((string) ($m->name ?? '')) === 'TBD',
                            'lineup_role' => $m->lineup_role,
                        ])
                        ->filter(fn ($p) => ! empty($p['name']))
                        ->values()
                        ->all();
                },
            ),
            'is_my_team' => $this->when(
                $this->relationLoaded('memberships') && auth('student')->check(),
                fn () => $this->memberships->contains(
                    'student_id',
                    auth('student')->id(),
                ),
            ),
            'custom_member_names' => $this->when(
                $this->relationLoaded('memberships'),
                fn () => $this->memberships
                    ->whereNull('student_id')
                    ->filter(fn ($m) => ! empty($m->name) && strtoupper((string) $m->name) !== 'TBD')
                    ->pluck('name')
                    ->values()
                    ->all(),
            ),
            'last_actor' => $this->lastActorPayload(),
        ];
    }
}
