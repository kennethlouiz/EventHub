<?php

namespace App\Http\Requests\Organization;

use App\Models\Event;
use Illuminate\Foundation\Http\FormRequest;

class UpdateAttendanceSessionRequest extends FormRequest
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
                'sometimes', 'required', 'date_format:Y-m-d',
                'after_or_equal:'.$event->start_datetime->timezone($timezone)->format('Y-m-d'),
                'before_or_equal:'.$event->end_datetime->timezone($timezone)->format('Y-m-d'),
            ],
            'start_time' => ['nullable', 'date_format:H:i'],
            'end_time' => $endTimeRules,
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
        ];
    }
}
