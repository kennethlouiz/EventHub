<?php

namespace App\Support;

use App\Models\AcademicProgram;
use App\Models\College;
use App\Models\CompetitionTeam;
use App\Models\CulturalEntry;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationUpdateRequest;
use App\Models\Student;
use App\Models\SwissPlayer;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Validator;

/**
 * Resolve current academic choices and legacy aliases from a scoped DB snapshot.
 *
 * Programs can be offered by multiple colleges. Active catalog/offerings control
 * new choices; historical strings remain resolvable after deactivation. Call
 * forget() after mutations so the same scoped instance does not serve stale data.
 */
class AcademicCatalog
{
    /** @param array{colleges: list<array<string, mixed>>, programs: list<array<string, mixed>>}|null $snapshot */
    public function __construct(private ?array $snapshot = null) {}

    /** @return array{colleges: list<array<string, mixed>>, programs: list<array<string, mixed>>} */
    public function snapshot(): array
    {
        return $this->snapshot ??= [
            'colleges' => College::query()->orderBy('id')->get()->toArray(),
            'programs' => AcademicProgram::query()->with('colleges')->orderBy('id')->get()->map(fn (AcademicProgram $program): array => [
                ...$program->only(['id', 'code', 'name', 'aliases', 'is_active', 'year_levels', 'sections']),
                'colleges' => $program->colleges->map(fn (College $college): array => [
                    'id' => $college->id,
                    'is_active' => (bool) $college->pivot->is_active,
                ])->all(),
            ])->all(),
        ];
    }

    public function forget(): void
    {
        $this->snapshot = null;
    }

    /**
     * Delete only a college unused by historical records and event rules.
     *
     * Alias-aware checks include pending/old organization departments and
     * competition participants. Locks the college in a transaction, detaches
     * offerings and clears the scoped snapshot; deactivate in-use entries.
     *
     * @throws ValidationException When records or event rules reference the college.
     * @throws ModelNotFoundException When already removed.
     */
    public function deleteCollege(College $college): void
    {
        DB::transaction(function () use ($college): void {
            $college = College::query()->lockForUpdate()->findOrFail($college->id);
            $this->forget();

            foreach ([
                [Student::class, 'department'],
                [Organization::class, 'department'],
                [OrganizationUpdateRequest::class, 'department'],
                [OrganizationUpdateRequest::class, 'old_department'],
                [CompetitionTeam::class, 'department'],
                [CulturalEntry::class, 'department'],
                [SwissPlayer::class, 'department'],
            ] as [$model, $field]) {
                if ($model::query()->whereNotNull($field)->distinct()->pluck($field)->contains(
                    fn (string $value): bool => ($this->college($value)['id'] ?? null) === $college->id,
                )) {
                    throw ValidationException::withMessages(['deletion' => 'This college is used by existing records. Deactivate it instead to preserve academic history.']);
                }
            }

            if ($this->hasEventReference($college->id, ['allowed_departments', 'fee_exempted_departments'])) {
                throw ValidationException::withMessages(['deletion' => 'This college is used by existing events. Deactivate it instead to preserve event rules.']);
            }

            $college->programs()->detach();
            $college->delete();
        });

        $this->forget();
    }

    /**
     * Delete an unreferenced program and its offerings under a row lock.
     *
     * Student courses and event eligibility/exemption rules are resolved through
     * aliases before deletion. Deactivation preserves history for in-use programs.
     *
     * @throws ValidationException When students or event rules reference the program.
     */
    public function deleteProgram(AcademicProgram $program): void
    {
        DB::transaction(function () use ($program): void {
            $program = AcademicProgram::query()->lockForUpdate()->findOrFail($program->id);
            $this->forget();

            if (Student::query()->whereNotNull('course')->distinct()->pluck('course')->contains(
                fn (string $value): bool => ($this->program($value)['id'] ?? null) === $program->id,
            )) {
                throw ValidationException::withMessages(['deletion' => 'This program is used by existing students. Deactivate it instead to preserve academic history.']);
            }

            if ($this->hasEventReference($program->id, ['allowed_programs', 'fee_exempted_programs'], true)) {
                throw ValidationException::withMessages(['deletion' => 'This program is used by existing events. Deactivate it instead to preserve event rules.']);
            }

            $program->colleges()->detach();
            $program->delete();
        });

        $this->forget();
    }

    /** @param list<string> $fields */
    private function hasEventReference(int $id, array $fields, bool $program = false): bool
    {
        foreach (Event::query()->select($fields)->cursor() as $event) {
            foreach ($fields as $field) {
                foreach ($event->{$field} ?? [] as $value) {
                    $record = $program ? $this->program($value) : $this->college($value);
                    if (($record['id'] ?? null) === $id) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    /** @return list<array<string, mixed>> */
    public function colleges(bool $activeOnly = false): array
    {
        return array_values(array_filter($this->snapshot()['colleges'], fn (array $college): bool => ! $activeOnly || $college['is_active']));
    }

    /** @return array<string, mixed>|null */
    public function college(?string $value): ?array
    {
        $normalized = Str::lower(trim((string) $value));
        if ($normalized === '') {
            return null;
        }

        foreach ($this->colleges() as $college) {
            foreach ($this->collegeValues($college['code']) as $candidate) {
                if (Str::lower($candidate) === $normalized) {
                    return $college;
                }
            }
        }

        if (preg_match('/\\(([^)]+)\\)\\s*$/', $normalized, $matches) === 1) {
            foreach ($this->colleges() as $college) {
                if (Str::lower($college['code']) === $matches[1]) {
                    return $college;
                }
            }
        }

        return null;
    }

    /** @return list<string> */
    public function collegeValues(string $code): array
    {
        foreach ($this->colleges() as $college) {
            if ($college['code'] === $code) {
                return array_values(array_unique([
                    $college['code'], $college['name'], $college['name'].' ('.$college['code'].')', ...$college['aliases'],
                ]));
            }
        }

        return [$code];
    }

    /** @return list<array<string, mixed>> */
    public function programs(?string $college = null, bool $activeOnly = false): array
    {
        $selectedCollege = $college === null ? null : $this->college($college);
        if ($college !== null && ($selectedCollege === null || ($activeOnly && ! $selectedCollege['is_active']))) {
            return [];
        }

        return array_values(array_filter($this->snapshot()['programs'], function (array $program) use ($selectedCollege, $activeOnly): bool {
            if ($activeOnly && ! $program['is_active']) {
                return false;
            }

            if ($selectedCollege === null) {
                if (! $activeOnly) {
                    return true;
                }

                $activeCollegeIds = array_column($this->colleges(true), 'id');
                foreach ($program['colleges'] as $offering) {
                    if ($offering['is_active'] && in_array($offering['id'], $activeCollegeIds, true)) {
                        return true;
                    }
                }

                return false;
            }

            foreach ($program['colleges'] as $offering) {
                if ($offering['id'] === $selectedCollege['id'] && (! $activeOnly || $offering['is_active'])) {
                    return true;
                }
            }

            return false;
        }));
    }

    /** @return array<string, mixed>|null */
    public function program(?string $value): ?array
    {
        $normalized = Str::lower(trim((string) $value));
        if ($normalized === '') {
            return null;
        }

        foreach ($this->programs() as $program) {
            foreach ([$program['code'], $program['name'], ...$program['aliases']] as $candidate) {
                if (Str::lower($candidate) === $normalized) {
                    return $program;
                }
            }
        }

        $simplify = fn (string $text): string => trim((string) preg_replace('/\\s+/', ' ', (string) preg_replace('/\\b(bachelor of science in|bachelor of science|bachelor in|bachelor of)\\b/i', 'bs', Str::lower($text))));

        foreach ($this->programs() as $program) {
            if ($simplify($program['name']) === $simplify($normalized)) {
                return $program;
            }
        }

        $matches = [];
        foreach ($this->programs() as $program) {
            foreach ($program['aliases'] as $alias) {
                if (str_contains($normalized, Str::lower($alias))) {
                    $matches[mb_strlen($alias)] = $program;
                }
            }
        }
        krsort($matches);

        return $matches === [] ? null : reset($matches);
    }

    /** @return list<string> */
    public function selectableCollegeCodes(?string $current = null): array
    {
        $codes = array_column($this->colleges(true), 'code');
        $existing = $this->college($current);

        return array_values(array_unique([...$codes, ...($existing === null ? [] : [$existing['code']])]));
    }

    /** @return list<string> */
    public function selectableProgramCodes(?array $current = null): array
    {
        return array_values(array_unique([...array_column($this->programs(activeOnly: true), 'code'), ...($current ?? [])]));
    }

    /** @return list<string> */
    public function eventCodes(Request $request, string $field, bool $program = false): array
    {
        $event = $request->route('event');
        $saved = $event instanceof Event ? ($event->{$field} ?? []) : [];

        return $program ? $this->selectableProgramCodes($saved) : array_values(array_unique([...$this->selectableCollegeCodes(), ...$saved]));
    }

    public function validateIdentity(Validator $validator, string $kind, string $code, string $name, ?int $exceptId): void
    {
        foreach ($this->snapshot()[$kind] as $record) {
            if ($record['id'] === $exceptId) {
                continue;
            }

            $identifiers = array_map(fn (string $value): string => Str::lower(trim($value)), [$record['code'], $record['name'], ...$record['aliases']]);
            if (in_array(Str::lower($code), $identifiers, true)) {
                $validator->errors()->add('code', 'This code conflicts with an existing catalog entry or historical name.');
            }
            if (in_array(Str::lower($name), $identifiers, true)) {
                $validator->errors()->add('name', 'This name conflicts with an existing catalog entry or historical name.');
            }
        }
    }

    /** @param list<int> $collegeIds */
    public function saveOfferings(AcademicProgram $program, array $collegeIds): void
    {
        $program->colleges()->newPivotStatement()->where('academic_program_id', $program->id)->update(['is_active' => false, 'updated_at' => now()]);
        $program->colleges()->syncWithPivotValues($collegeIds, ['is_active' => true], false);
        $this->forget();
    }
}
