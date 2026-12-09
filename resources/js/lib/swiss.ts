/**
 * Editable Swiss configuration; decimal point strings are normalized to fixed-point units on the server.
 *
 * Revision identifies the server snapshot and must accompany managed mutations.
 */
export interface SwissSettings {
    round_count: number;
    max_players: number | '';
    win_points: string;
    draw_points: string;
    loss_points: string;
    bye_points: string;
    tie_breakers: string[];
    time_control: string;
    round_schedule: { number: number; scheduled_at: string; venue: string }[];
    revision?: number | null;
    locked?: boolean;
    state?: string;
    completed_rounds?: number;
    players_count?: number;
}
export function defaultSwissSettings(): SwissSettings {
    return {
        round_count: 7,
        max_players: '',
        win_points: '1',
        draw_points: '0.5',
        loss_points: '0',
        bye_points: '1',
        tie_breakers: ['buchholz', 'sonneborn_berger', 'wins'],
        time_control: '',
        round_schedule: [],
    };
}
export const swissTieLabels: Record<string, string> = {
    buchholz: 'Buchholz',
    sonneborn_berger: 'Sonneborn–Berger',
    wins: 'Match wins',
};
export const swissResults: Record<string, string> = {
    white_win: 'White win',
    black_win: 'Black win',
    draw: 'Draw',
    white_forfeit_win: 'White wins by forfeit',
    black_forfeit_win: 'Black wins by forfeit',
    double_forfeit: 'Double forfeit',
    bye: 'Pairing bye',
};
export function moveSwissItem<T>(
    items: T[],
    index: number,
    offset: number,
): T[] {
    const next = [...items];
    const target = index + offset;
    if (target < 0 || target >= items.length) return next;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
}
export function focusSwissError(errors: Record<string, string>) {
    requestAnimationFrame(() => {
        let path = Object.keys(errors)[0] ?? '';
        let field: HTMLElement | null = null;
        while (path && field === null) {
            field =
                document.getElementsByName(path)[0] ??
                document.getElementById(path);
            path = path.split('.').slice(0, -1).join('.');
        }
        field ??= document.getElementById('swiss-errors');
        field?.scrollIntoView({
            block: 'center',
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'instant'
                : 'smooth',
        });
        field?.focus({ preventScroll: true });
    });
}
