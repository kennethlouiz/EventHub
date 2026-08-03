export const OTHER_VENUE_VALUE = '__other__';

export function isCustomVenue(venue: string | null | undefined, venues: string[]): boolean {
    if (venue == null || venue.trim() === '') {
        return false;
    }

    return !venues.includes(venue);
}

export function resolveVenueSelectValue(venue: string | null | undefined, venues: string[]): string {
    if (venue == null || venue.trim() === '') {
        return '';
    }

    if (venues.includes(venue)) {
        return venue;
    }

    return OTHER_VENUE_VALUE;
}
