import {
    formatEventDateWithWeekday,
    formatEventTimeRange,
} from '@/lib/event-datetime';

export function ScheduleDayLabel({
    day,
}: {
    day: { date: string; start_time: string; end_time: string };
}) {
    return (
        <span className="flex flex-col gap-1 text-left">
            <span className="text-sm font-medium">
                {formatEventDateWithWeekday(day.date + 'T00:00:00')}
            </span>
            <span className="text-xs text-muted-foreground">
                {formatEventTimeRange(
                    day.date + 'T' + day.start_time,
                    day.date + 'T' + day.end_time,
                )}
            </span>
        </span>
    );
}
