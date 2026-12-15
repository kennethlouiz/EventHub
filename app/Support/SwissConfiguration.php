<?php

namespace App\Support;

use App\Models\Event;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Normalize the application's Campus Swiss settings and hundredth-point scoring units. */
class SwissConfiguration
{
    public const TIE_BREAKERS = ['buchholz', 'sonneborn_berger', 'wins'];

    public static function defaults(): array
    {
        return ['round_count' => 7, 'win_points' => '1.00', 'draw_points' => '0.50', 'loss_points' => '0.00', 'bye_points' => '1.00', 'tie_breakers' => self::TIE_BREAKERS, 'time_control' => '', 'round_schedule' => []];
    }

    public static function rules(string $prefix = ''): array
    {
        return [
            $prefix.'round_count' => ['sometimes', 'integer', 'min:1', 'max:20'],
            $prefix.'max_players' => ['required', 'integer', 'min:2', 'max:128'],
            $prefix.'win_points' => ['sometimes', 'numeric', 'decimal:0,2', 'min:0', 'max:999999.99'],
            $prefix.'draw_points' => ['sometimes', 'numeric', 'decimal:0,2', 'min:0', 'max:999999.99'],
            $prefix.'loss_points' => ['sometimes', 'numeric', 'decimal:0,2', 'min:0', 'max:999999.99'],
            $prefix.'bye_points' => ['sometimes', 'numeric', 'decimal:0,2', 'min:0', 'max:999999.99'],
            $prefix.'tie_breakers' => ['sometimes', 'array', 'max:3'],
            $prefix.'tie_breakers.*' => ['string', 'distinct', Rule::in(self::TIE_BREAKERS)],
            $prefix.'time_control' => ['nullable', 'string', 'max:255'],
            $prefix.'round_schedule' => ['sometimes', 'array', 'max:20'],
            $prefix.'round_schedule.*.number' => ['required', 'integer', 'distinct', 'min:1', 'max:20'],
            $prefix.'round_schedule.*.scheduled_at' => ['nullable', 'date'],
            $prefix.'round_schedule.*.venue' => ['nullable', 'string', 'max:255'],
            $prefix.'revision' => ['sometimes', 'integer', 'min:0'],
        ];
    }

    /**
     * Validate merged settings and format points as two-decimal strings.
     * Win/draw/loss must strictly descend; bye points stay between loss and win.
     * Scheduled rounds must fit the event window and round count. Completed sports
     * rounds are exempt from a newly configured games-start-date lower bound.
     *
     * @param  list<int>  $completedRoundNumbers
     * @return array<string, mixed> Validated configuration without the revision token.
     *
     * @throws ValidationException Errors are rekeyed beneath the supplied field prefix.
     */
    public static function normalize(array $input, Event $event, string $prefix = 'swiss', ?string $gamesStartDate = null, array $completedRoundNumbers = []): array
    {
        $data = array_replace(self::defaults(), $input);
        try {
            $data = Validator::make($data, self::rules())->validate();
            $win = self::units($data['win_points']);
            $draw = self::units($data['draw_points']);
            $loss = self::units($data['loss_points']);
            $bye = self::units($data['bye_points']);
            $errors = [];
            if (! ($win > $draw && $draw > $loss)) {
                $errors['win_points'] = 'Win points must exceed draw points, and draw points must exceed loss points.';
            }
            if ($bye < $loss || $bye > $win) {
                $errors['bye_points'] = 'Bye points must be between loss and win points.';
            }
            foreach ($data['round_schedule'] as $index => &$schedule) {
                $schedule['number'] = (int) $schedule['number'];
                if ($schedule['number'] > $data['round_count']) {
                    $errors["round_schedule.{$index}.number"] = 'The scheduled round exceeds the configured round count.';
                }
                if (! empty($schedule['scheduled_at'])) {
                    $moment = Carbon::parse($schedule['scheduled_at']);
                    if ($moment->lt($event->start_datetime) || $moment->gt($event->end_datetime)) {
                        $errors["round_schedule.{$index}.scheduled_at"] = 'Round schedules must fall within the event dates and times.';
                    }
                    if ($gamesStartDate !== null && ! in_array($schedule['number'], $completedRoundNumbers, true)
                        && $moment->copy()->timezone(config('app.timezone'))->format('Y-m-d') < $gamesStartDate) {
                        $errors["round_schedule.{$index}.scheduled_at"] = 'Sports rounds must be scheduled on or after the games start date.';
                    }
                    $schedule['scheduled_at'] = $moment->toIso8601String();
                }
            }
            unset($schedule);
            if ($errors !== []) {
                throw ValidationException::withMessages($errors);
            }
            foreach (['win_points', 'draw_points', 'loss_points', 'bye_points'] as $key) {
                $data[$key] = number_format(self::units($data[$key]) / 100, 2, '.', '');
            }
            $data['round_count'] = (int) $data['round_count'];
            $data['max_players'] = (int) $data['max_players'];
            $data['time_control'] = $data['time_control'] ?? '';
            unset($data['revision']);

            return $data;
        } catch (ValidationException $exception) {
            throw ValidationException::withMessages(collect($exception->errors())->mapWithKeys(fn ($messages, $key) => [$prefix.'.'.$key => $messages])->all());
        }
    }

    /**
     * Convert validated nonnegative decimal points to hundredths without float arithmetic.
     * Extra fractional digits are truncated; validation is the caller's responsibility.
     */
    public static function units(string|int|float $points): int
    {
        $parts = explode('.', (string) $points);

        return ((int) $parts[0] * 100) + (int) str_pad(substr($parts[1] ?? '', 0, 2), 2, '0');
    }
}
