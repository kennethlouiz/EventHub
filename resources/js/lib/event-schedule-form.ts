export type ScheduleDayDraft = {
    date: string;
    start_time: string;
    end_time: string;
};

/** Derive the legacy bounds without changing row order or hiding incomplete rows. */
/**
 * Derive outer wall-clock bounds from selected dates without filling gap days.
 *
 * Uses sortable local datetime strings; backend schedule validation remains authoritative.
 */
export function scheduleDayBounds(days: ScheduleDayDraft[]) {
    const starts = days
        .filter((day) => day.date && day.start_time)
        .map((day) => `${day.date}T${day.start_time}`)
        .sort();
    const ends = days
        .filter((day) => day.date && day.end_time)
        .map((day) => `${day.date}T${day.end_time}`)
        .sort();

    return { start_datetime: starts[0] ?? '', end_datetime: ends.at(-1) ?? '' };
}
