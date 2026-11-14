/**
 * Shared formatting for event start/end display on cards and details.
 *
 * Event schedule values from the API are app-timezone wall clocks
 * (e.g. "2026-08-02T08:00:00"), not UTC "Z" timestamps.
 */

function parseAppDateTime(iso: string | null | undefined): Date | null {
    if (!iso) {
        return null;
    }

    const wallClock = iso.match(
        /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/,
    );

    if (wallClock && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(iso)) {
        const [, year, month, day, hour, minute, second] = wallClock;

        return new Date(
            Number(year),
            Number(month) - 1,
            Number(day),
            Number(hour),
            Number(minute),
            second ? Number(second) : 0,
        );
    }

    const date = new Date(iso);

    return Number.isNaN(date.getTime()) ? null : appWallClock(date);
}

function sameCalendarDay(start: Date, end: Date): boolean {
    return (
        start.getFullYear() === end.getFullYear() &&
        start.getMonth() === end.getMonth() &&
        start.getDate() === end.getDate()
    );
}

export type EventScheduleLike = {
    start_datetime?: string | null;
    end_datetime?: string | null;
    status?: string;
    schedule_mode?: 'continuous' | 'specific_days';
    schedule_days?: { date: string; start_time: string; end_time: string }[];
};

function scheduleDays(event: EventScheduleLike) {
    return event.schedule_mode === 'specific_days'
        ? [...(event.schedule_days ?? [])].sort((a, b) =>
              a.date.localeCompare(b.date),
          )
        : [];
}

export function formatEventSchedule(event: EventScheduleLike): string {
    const days = scheduleDays(event);
    if (days.length === 0) {
        return formatEventDateRange(event.start_datetime, event.end_datetime);
    }
    if (days.length > 3) {
        return `${days.length} scheduled days · ${formatEventDate(`${days[0].date}T00:00:00`)}`;
    }
    return days
        .map((day) => formatEventDate(`${day.date}T00:00:00`))
        .join(' · ');
}

export function formatEventScheduleDetails(event: EventScheduleLike): string[] {
    const days = scheduleDays(event);
    if (days.length === 0) {
        return [
            `${formatEventDateRange(event.start_datetime, event.end_datetime)} · ${formatEventTimeRange(event.start_datetime, event.end_datetime)}`,
        ];
    }
    return days.map(
        (day) =>
            `${formatEventDateWithWeekday(`${day.date}T00:00:00`)} · ${formatEventTimeRange(`${day.date}T${day.start_time}`, `${day.date}T${day.end_time}`)}`,
    );
}

export function formatEventScheduleTime(
    event: EventScheduleLike,
    date?: Date,
): string {
    const days = scheduleDays(event);
    if (days.length === 0) {
        return formatEventTimeRange(event.start_datetime, event.end_datetime);
    }
    const day = date
        ? days.find((day) =>
              sameCalendarDay(parseAppDateTime(`${day.date}T00:00:00`)!, date),
          )
        : days[0];
    if (
        !day ||
        (!date &&
            days.some(
                (item) =>
                    item.start_time !== day.start_time ||
                    item.end_time !== day.end_time,
            ))
    ) {
        return 'Times vary by day';
    }
    return formatEventTimeRange(
        `${day.date}T${day.start_time}`,
        `${day.date}T${day.end_time}`,
    );
}

export function eventOccursOnDate(
    event: EventScheduleLike,
    date: Date,
): boolean {
    if (event.schedule_mode === 'specific_days') {
        return scheduleDays(event).some((day) =>
            sameCalendarDay(parseAppDateTime(`${day.date}T00:00:00`)!, date),
        );
    }
    const start = parseAppDateTime(event.start_datetime);
    const end = parseAppDateTime(event.end_datetime) ?? start;
    if (!start || !end) {
        return false;
    }
    const day = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
    ).getTime();
    const last =
        end.getHours() === 0 &&
        end.getMinutes() === 0 &&
        end.getTime() > start.getTime()
            ? new Date(end.getTime() - 1)
            : end;
    return (
        day >=
            new Date(
                start.getFullYear(),
                start.getMonth(),
                start.getDate(),
            ).getTime() &&
        day <=
            new Date(
                last.getFullYear(),
                last.getMonth(),
                last.getDate(),
            ).getTime()
    );
}

function appWallClock(moment: Date): Date {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(moment);
    const value = (type: string) =>
        parts.find((part) => part.type === type)?.value ?? '00';
    return new Date(
        Number(value('year')),
        Number(value('month')) - 1,
        Number(value('day')),
        Number(value('hour')),
        Number(value('minute')),
        Number(value('second')),
    );
}

export function eventScheduleStatus(
    event: EventScheduleLike,
    moment = new Date(),
) {
    const now = appWallClock(moment);
    const windows = scheduleDays(event).map((day) => ({
        start: parseAppDateTime(`${day.date}T${day.start_time}`)!,
        end: parseAppDateTime(`${day.date}T${day.end_time}`)!,
    }));
    if (windows.length === 0) {
        const start = parseAppDateTime(event.start_datetime);
        const end = parseAppDateTime(event.end_datetime);
        return {
            isActive: Boolean(start && end && now >= start && now < end),
            nextStart: start && start > now ? start : null,
            betweenDays: false,
        };
    }
    const isActive = windows.some(
        (window) => now >= window.start && now < window.end,
    );
    const nextStart =
        windows.find((window) => window.start > now)?.start ?? null;
    return {
        isActive,
        nextStart,
        betweenDays: !isActive && windows[0].start <= now && nextStart !== null,
    };
}

export function eventScheduleStatusLabel(
    event: EventScheduleLike,
    label: string,
    moment = new Date(),
): string {
    if (['cancelled', 'draft', 'completed'].includes(event.status ?? '')) {
        return label;
    }
    const { betweenDays, nextStart } = eventScheduleStatus(event, moment);
    return betweenDays && nextStart
        ? `Next: ${nextStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
        : label;
}

export function formatEventDate(iso: string | null | undefined): string {
    const date = parseAppDateTime(iso);

    if (!date) {
        return 'TBA';
    }

    return date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });
}

export function formatEventDateWithWeekday(
    iso: string | null | undefined,
): string {
    const date = parseAppDateTime(iso);

    if (!date) {
        return 'TBA';
    }

    return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: '2-digit',
        year: 'numeric',
    });
}

/**
 * Same-day events: "August 1, 2026"
 * Multi-day (same year): "August 1 – August 2, 2026"
 * Multi-year: "August 1, 2026 – January 2, 2027"
 */
export function formatEventDateRange(
    start: string | null | undefined,
    end: string | null | undefined,
): string {
    const startDate = parseAppDateTime(start);

    if (!startDate) {
        return 'TBA';
    }

    const endDate = parseAppDateTime(end);

    if (!endDate || sameCalendarDay(startDate, endDate)) {
        return formatEventDate(start);
    }

    if (startDate.getFullYear() === endDate.getFullYear()) {
        const startLabel = startDate.toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
        });
        const endLabel = endDate.toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
        });

        return `${startLabel} – ${endLabel}`;
    }

    return `${formatEventDate(start)} – ${formatEventDate(end)}`;
}

export function formatEventTimeRange(
    start: string | null | undefined,
    end: string | null | undefined,
): string {
    const startDate = parseAppDateTime(start);

    if (!startDate) {
        return 'TBA';
    }

    const options: Intl.DateTimeFormatOptions = {
        hour: 'numeric',
        minute: '2-digit',
    };
    const startLabel = startDate.toLocaleTimeString('en-US', options);
    const endDate = parseAppDateTime(end);

    if (!endDate) {
        return startLabel;
    }

    return `${startLabel} – ${endDate.toLocaleTimeString('en-US', options)}`;
}

/** Convert API datetime into `yyyy-MM-dd'T'HH:mm` for DateTimePicker / forms. */
export function toDateTimeLocalValue(iso: string | null | undefined): string {
    const date = parseAppDateTime(iso);

    if (!date) {
        return '';
    }

    const year = String(date.getFullYear());
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hour = String(date.getHours()).padStart(2, '0');
    const minute = String(date.getMinutes()).padStart(2, '0');

    return `${year}-${month}-${day}T${hour}:${minute}`;
}
