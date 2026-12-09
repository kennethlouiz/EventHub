<?php

namespace App\Http\Requests\Organization;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/**
 * Validate a manual attendance session's date and timeframe against its event.
 *
 * Session end_time is a lateness cutoff, not an automatic close instruction.
 * The controller separately authorizes and opens/closes the persisted session.
 */
class StoreAttendanceSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Event $event */
        $event = $this->route('event');
        $timezone = (string) config('app.timezone', 'Asia/Manila');
        $endTimeRules = ['nullable', 'date_format:H:i'];

        if ($this->filled('start_time')) {
            $endTimeRules[] = 'after:start_time';
        }

        return [
            'name' => ['required', 'string', 'max:100'],
            'session_date' => [
                'bail', 'sometimes', 'required', 'date_format:Y-m-d',
                function (string $attribute, mixed $value, \Closure $fail) use ($event): void {
                    if ($event->schedule_mode === 'specific_days' && ! $event->occursOn($value)) {
                        $fail('Choose one of the selected event days.');
                    }
                },
                'after_or_equal:'.$event->start_datetime->timezone($timezone)->format('Y-m-d'),
                'before_or_equal:'.$event->end_datetime->timezone($timezone)->format('Y-m-d'),
            ],
            'start_time' => ['nullable', 'date_format:H:i'],
            'end_time' => $endTimeRules,
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
        ];
    }

    /** @return list<callable> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            $event = $this->route('event');
            if ($event->schedule_mode !== 'specific_days' || $validator->errors()->isNotEmpty()) {
                return;
            }
            $session = $this->route('session');
            $date = $this->input('session_date', $session?->effectiveDate()?->format('Y-m-d') ?? $event->start_datetime->format('Y-m-d'));
            foreach (['start_time', 'end_time'] as $field) {
                $time = $this->input($field, $session?->{$field});
                if ($time !== null && ! $event->containsScheduleWindow($date.' '.$time, $date.' '.$time)) {
                    $validator->errors()->add($field, 'The session time must be within the selected event day.');
                }
            }
        }];
    }
}
