import { formatEventDate } from '@/lib/event-datetime';

interface GamesSchedule {
    competition_kind?: string | null;
    games_start_date?: string | null;
    effective_games_start_date?: string | null;
    start_datetime?: string | null;
}

export function GamesStartSummary({ event }: { event: GamesSchedule }) {
    if (
        !['sports', 'sports_and_cultural'].includes(
            event.competition_kind ?? '',
        )
    )
        return null;
    const date =
        event.games_start_date ??
        event.effective_games_start_date ??
        event.start_datetime?.slice(0, 10);
    if (!date) return null;

    return <span>Games start: {formatEventDate(`${date}T00:00:00`)}</span>;
}
