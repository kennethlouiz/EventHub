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

    return Number.isNaN(date.getTime()) ? null : date;
}

function sameCalendarDay(start: Date, end: Date): boolean {
    return (
        start.getFullYear() === end.getFullYear() &&
        start.getMonth() === end.getMonth() &&
        start.getDate() === end.getDate()
    );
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

export function formatEventDateWithWeekday(iso: string | null | undefined): string {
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

    const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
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
