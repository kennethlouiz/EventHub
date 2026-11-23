export const PLACEMENT_LABELS = {
    champion: 'Champion',
    first_runner_up: '1st Runner-Up',
    second_runner_up: '2nd Runner-Up',
    third_runner_up: '3rd Runner-Up',
    fourth_runner_up: '4th Runner-Up',
    participation: 'Participation',
} as const;

export type PlacementKey = keyof typeof PLACEMENT_LABELS;
export type PlacementPoints = Partial<Record<PlacementKey, number>>;
export type PlacementPointsInput = Partial<
    Record<PlacementKey, string | number>
>;

export const ZERO_PLACEMENT_POINTS: PlacementPoints = {
    champion: 0,
    first_runner_up: 0,
    second_runner_up: 0,
    participation: 0,
};

export function placementPointsSummary(points: PlacementPoints): string {
    return (Object.entries(PLACEMENT_LABELS) as [PlacementKey, string][])
        .filter(([key]) => points[key] !== undefined)
        .map(([key, label]) => `${label}: ${points[key]} pts`)
        .join(' · ');
}
