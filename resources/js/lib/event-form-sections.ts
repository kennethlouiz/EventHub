import type { CompetitionKind, SportEventFormat } from '@/types/models';

export type EventFormSection = 'sports' | 'cultural';

export interface EventFormSportEntry {
    id: number | null;
    sport_type: string;
    format: SportEventFormat | '';
    sport_venue: string;
    schedule: string;
    officials: string;
    bracket_format: string;
    has_third_place_match: boolean;
    allow_draws: boolean;
    win_points: string;
    draw_points: string;
    loss_points: string;
    tie_breakers: string[];
    playoff_format: string;
    playoff_qualifiers: string;
    schedule_start_time: string;
    schedule_end_time: string;
    match_duration_minutes: string;
    minimum_rest_minutes: string;
    schedule_venues: string[];
}

export interface EventFormCulturalEntry {
    id: number | null;
    cultural_type: string;
    venue: string;
    schedule: string;
}

export interface EventFormData {
    title: string;
    description: string;
    category: string;
    competition_kind: string;
    competition_ruleset: string;
    is_published: boolean;
    venue: string;
    location_url?: string;
    start_datetime: string;
    end_datetime: string;
    registration_deadline: string;
    max_participants: string;
    is_featured: boolean;
    attendance_required: boolean;
    has_fee: boolean;
    fee: string;
    fee_exempted_departments?: string[];
    fee_exempted_programs?: string[];
    sports: EventFormSportEntry[];
    culturals: EventFormCulturalEntry[];
    restrict_departments: boolean;
    allowed_departments: string[];
    allowed_programs: string[];
    collaborator_ids: number[];
    banner_image: File | null;
    declared_teams?: Array<{
        name: string;
        code?: string;
        color?: string;
        department?: string;
    }>;
}

export interface EventFormContext {
    showCompetitionType: boolean;
    visibleSections: EventFormSection[];
}

const SPORTS_KINDS: CompetitionKind[] = ['sports', 'sports_and_cultural'];
const CULTURAL_KINDS: CompetitionKind[] = ['cultural', 'sports_and_cultural'];

export function createEmptySportEntry(sportType = ''): EventFormSportEntry {
    return {
        id: null,
        sport_type: sportType,
        format: 'team',
        sport_venue: '',
        schedule: '',
        officials: '',
        bracket_format: '',
        has_third_place_match: false,
        allow_draws: true,
        win_points: '3',
        draw_points: '1',
        loss_points: '0',
        tie_breakers: [
            'head_to_head',
            'point_diff',
            'points_for',
            'wins',
            'organizer_decision',
        ],
        playoff_format: 'none',
        playoff_qualifiers: '',
        schedule_start_time: '08:00',
        schedule_end_time: '18:00',
        match_duration_minutes: '60',
        minimum_rest_minutes: '30',
        schedule_venues: [],
    };
}

export function createEmptyCulturalEntry(
    culturalType = '',
): EventFormCulturalEntry {
    return {
        id: null,
        cultural_type: culturalType,
        venue: '',
        schedule: '',
    };
}

export function includesSportsSection(
    category: string,
    competitionKind: string,
): boolean {
    return (
        category === 'competition' &&
        SPORTS_KINDS.includes(competitionKind as CompetitionKind)
    );
}

export function includesCulturalSection(
    category: string,
    competitionKind: string,
): boolean {
    return (
        category === 'competition' &&
        CULTURAL_KINDS.includes(competitionKind as CompetitionKind)
    );
}

export function resolveFormContext(
    category: string,
    competitionKind: string,
): EventFormContext {
    return {
        showCompetitionType: category === 'competition',
        visibleSections: [
            ...(includesSportsSection(category, competitionKind)
                ? (['sports'] as const)
                : []),
            ...(includesCulturalSection(category, competitionKind)
                ? (['cultural'] as const)
                : []),
        ],
    };
}

export function clearInactiveSectionFields(
    data: EventFormData,
    context: EventFormContext,
): Partial<EventFormData> {
    const patch: Partial<EventFormData> = {};

    if (!context.visibleSections.includes('sports')) {
        patch.sports = [];
    }

    if (!context.visibleSections.includes('cultural')) {
        patch.culturals = [];
    }

    return patch;
}

/**
 * Prepare form data for submit: drop sport/cultural keys that do not apply
 * so Laravel `prohibited` rules are not tripped by leftover defaults.
 */
export function stripInactiveFormFields(
    data: EventFormData,
): Record<string, unknown> {
    const context = resolveFormContext(data.category, data.competition_kind);
    const payload: Record<string, unknown> = {
        ...data,
        collaborator_ids: data.collaborator_ids,
        competition_kind:
            data.category === 'competition' ? data.competition_kind : '',
    };

    if (data.category === 'competition') {
        delete payload.registration_deadline;
        if (data.declared_teams && data.declared_teams.length > 0) {
            payload.declared_teams = data.declared_teams;
        }
    }

    if (!data.has_fee) {
        payload.fee = '';
        payload.fee_exempted_departments = [];
        payload.fee_exempted_programs = [];
    } else if (data.restrict_departments) {
        payload.fee_exempted_departments = [];
        payload.fee_exempted_programs = [];
    }

    if (!context.visibleSections.includes('sports')) {
        delete payload.sports;
    } else {
        payload.sports = data.sports.map((sport) => ({
            id: sport.id,
            sport_type: sport.sport_type,
            format: sport.format,
            sport_venue: sport.sport_venue || null,
            schedule: sport.schedule || null,
            officials: sport.officials || null,
            bracket_format: sport.bracket_format || null,
            has_third_place_match: Boolean(sport.has_third_place_match),
            allow_draws: Boolean(sport.allow_draws),
            win_points: Number(sport.win_points || 0),
            draw_points: Number(sport.draw_points || 0),
            loss_points: Number(sport.loss_points || 0),
            tie_breakers: sport.tie_breakers,
            playoff_format: sport.playoff_format || 'none',
            playoff_qualifiers: sport.playoff_qualifiers
                ? Number(sport.playoff_qualifiers)
                : null,
            schedule_start_time: sport.schedule_start_time || null,
            schedule_end_time: sport.schedule_end_time || null,
            match_duration_minutes: Number(sport.match_duration_minutes || 60),
            minimum_rest_minutes: Number(sport.minimum_rest_minutes || 0),
            schedule_venues: sport.schedule_venues,
        }));
    }

    if (!context.visibleSections.includes('cultural')) {
        delete payload.culturals;
    } else {
        payload.culturals = data.culturals.map((cultural) => ({
            id: cultural.id,
            cultural_type: cultural.cultural_type,
            venue: cultural.venue || null,
            schedule: cultural.schedule || null,
        }));
    }

    return payload;
}

export function fieldsToClearOnContextChange(
    previousContext: EventFormContext,
    nextContext: EventFormContext,
    defaultSportType = '',
    defaultCulturalType = '',
): Partial<EventFormData> {
    const patch: Partial<EventFormData> = {};

    if (
        previousContext.visibleSections.includes('sports') &&
        !nextContext.visibleSections.includes('sports')
    ) {
        patch.sports = [];
    }

    if (
        previousContext.visibleSections.includes('cultural') &&
        !nextContext.visibleSections.includes('cultural')
    ) {
        patch.culturals = [];
    }

    if (
        !previousContext.visibleSections.includes('sports') &&
        nextContext.visibleSections.includes('sports')
    ) {
        patch.sports = [createEmptySportEntry(defaultSportType)];
    }

    if (
        !previousContext.visibleSections.includes('cultural') &&
        nextContext.visibleSections.includes('cultural')
    ) {
        patch.culturals = [createEmptyCulturalEntry(defaultCulturalType)];
    }

    if (!nextContext.showCompetitionType) {
        Object.assign(patch, {
            competition_kind: '',
            sports: [],
            culturals: [],
        });
    }

    return patch;
}
