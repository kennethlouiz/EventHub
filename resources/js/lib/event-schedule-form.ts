export type ScheduleDayDraft = {
    date: string;
    start_time: string;
    end_time: string;
};

/** Derive the legacy bounds without changing row order or hiding incomplete rows. */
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
