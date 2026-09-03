<?php

namespace App\Http\Requests\Organization;

use App\Models\Event;
use App\Support\Departments;
use App\Support\OrganizationContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReportFilterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<mixed>>
     */
    public function rules(): array
    {
        return [
            'event_id' => ['nullable', 'integer', 'min:1'],
            'category' => ['nullable', 'string', 'max:100', Rule::in($this->categoryValues())],
            'status' => ['nullable', Rule::in(['draft', 'published', 'ongoing', 'completed', 'cancelled'])],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'registration_status' => ['nullable', Rule::in(['registered', 'waitlisted', 'cancelled'])],
            'department' => ['nullable', 'string', 'max:100', Rule::in($this->departmentValues())],
            'search' => ['nullable', 'string', 'max:150'],
            'sort' => ['nullable', Rule::in([
                'title',
                'category',
                'start_datetime',
                'status',
                'registrations',
                'confirmed',
                'eligible',
                'attended',
                'attendance_rate',
                'evaluation_response_rate',
                'average_rating',
            ])],
            'direction' => ['nullable', Rule::in(['asc', 'desc'])],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    /**
     * @return array{
     *     event_id: ?int,
     *     category: ?string,
     *     status: ?string,
     *     date_from: ?string,
     *     date_to: ?string,
     *     registration_status: ?string,
     *     department: ?string,
     *     search: ?string,
     *     sort: string,
     *     direction: string,
     *     page: int
     * }
     */
    public function filters(): array
    {
        $validated = $this->validated();

        return [
            'event_id' => isset($validated['event_id']) ? (int) $validated['event_id'] : null,
            'category' => $validated['category'] ?? null,
            'status' => $validated['status'] ?? null,
            'date_from' => $validated['date_from'] ?? null,
            'date_to' => $validated['date_to'] ?? null,
            'registration_status' => $validated['registration_status'] ?? null,
            'department' => $validated['department'] ?? $this->defaultDepartment(),
            'search' => $validated['search'] ?? null,
            'sort' => $validated['sort'] ?? 'start_datetime',
            'direction' => $validated['direction'] ?? 'desc',
            'page' => isset($validated['page']) ? (int) $validated['page'] : 1,
        ];
    }

    /**
     * @return list<string>
     */
    private function categoryValues(): array
    {
        $organization = app(OrganizationContext::class)->organization();
        $events = Event::query()
            ->accessibleTo($organization)
            ->get(['category', 'competition_kind']);

        return $events
            ->flatMap(fn (Event $event): array => array_values(array_filter([
                $event->category,
                $event->competition_kind,
            ])))
            ->unique()
            ->values()
            ->all();
    }

    /**
     * @return list<string>
     */
    private function departmentValues(): array
    {
        $department = $this->defaultDepartment();

        return $department === null
            ? []
            : array_values(array_unique([
                $department,
                Departments::resolveCode($department),
                Departments::LABELS[Departments::resolveCode($department)] ?? null,
            ]));
    }

    private function defaultDepartment(): ?string
    {
        return app(OrganizationContext::class)->organization()->department;
    }
}
