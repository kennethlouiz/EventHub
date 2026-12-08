import type { PlacementPointsInput } from '@/lib/placement-points';
import type { SwissSettings } from '@/lib/swiss';
import type { CompetitionKind, SportEventFormat } from '@/types/models';

export type EventFormSection = 'sports' | 'cultural' | 'custom';

export interface EventFormRubricCriterion {
    name: string;
    weight: string;
}

export interface EventFormSportEntry {
    placement_points?: PlacementPointsInput | null;
    rules_guidelines?: string;
    swiss?: SwissSettings;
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
    placement_points?: PlacementPointsInput | null;
    uses_quiz_rounds?: boolean;
    competition_format?: 'judged' | 'swiss';
    swiss?: SwissSettings;
    id: number | null;
    cultural_type: string;
    venue: string;
    schedule: string;
    max_slots?: string;
    rules_guidelines?: string;
    rubrics?: EventFormRubricCriterion[];
}

export interface EventFormData {
    title: string;
    description: string;
    category: string;
    competition_kind: string;
    competition_ruleset: string;
    overall_scoring_mode?: string;
    selected_sports?: string[];
    selected_culturals?: string[];
    is_published: boolean;
    submit_for_verification?: boolean;
    proposal?: File | null;
    venue: string;
    location_url?: string;
    start_datetime: string;
    end_datetime: string;
    games_start_date?: string;
    schedule_mode?: 'continuous' | 'specific_days';
    schedule_days?: Array<{
        date: string;
        start_time: string;
        end_time: string;
    }>;
    registration_deadline: string;
    accepts_registrations?: boolean;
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
    collaborator_duties?: Record<number, string[]>;
    banner_image: File | null;
    declared_teams?: Array<{
        name: string;
        code?: string;
        color?: string;
        department?: string;
        avatar?: File | null;
    }>;
}

export interface EventFormContext {
    showCompetitionType: boolean;
    visibleSections: EventFormSection[];
}

const SPORTS_KINDS: CompetitionKind[] = ['sports', 'sports_and_cultural'];
const CULTURAL_KINDS: CompetitionKind[] = ['cultural', 'sports_and_cultural'];
const CUSTOM_KINDS: CompetitionKind[] = ['custom'];

export function createEmptySportEntry(sportType = ''): EventFormSportEntry {
    const isChess = sportType.toLowerCase().includes('chess');

    return {
        id: null,
        sport_type: sportType,
        format: sportType === 'Chess (Open)' ? 'individual' : 'team',
        sport_venue: '',
        schedule: '',
        officials: '',
        bracket_format: isChess ? 'round_robin' : '',
        has_third_place_match: false,
        allow_draws: true,
        win_points: isChess ? '2' : '3',
        draw_points: '1',
        loss_points: '0',
        tie_breakers: isChess
            ? [
                  'points_for',
                  'head_to_head',
                  'point_diff',
                  'wins',
                  'organizer_decision',
              ]
            : [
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

export interface OfficialSportTemplate {
    sport_type: string;
    format: SportEventFormat;
    bracket_format: string;
    has_third_place_match?: boolean;
    allow_draws?: boolean;
    win_points?: number;
    draw_points?: number;
    loss_points?: number;
    tie_breakers?: string[];
    match_duration_minutes?: number;
    default_venue?: string;
}

export function withOfficialCompetitionEntries(
    data: EventFormData,
    templates: OfficialSportTemplate[],
): EventFormData {
    if (data.competition_ruleset !== 'cspc_intramurals_2025') return data;
    return {
        ...data,
        sports: (data.selected_sports ?? []).map((type) => {
            const existing = data.sports.find(
                (entry) => entry.sport_type === type,
            );
            if (existing) return existing;
            const template = templates.find(
                (entry) => entry.sport_type === type,
            );
            return {
                ...createEmptySportEntry(type),
                format: template?.format ?? 'team',
                bracket_format: template?.bracket_format ?? '',
                has_third_place_match: template?.has_third_place_match ?? true,
                allow_draws: template?.allow_draws ?? false,
                win_points: String(template?.win_points ?? 3),
                draw_points: String(template?.draw_points ?? 1),
                loss_points: String(template?.loss_points ?? 0),
                tie_breakers:
                    template?.tie_breakers ??
                    createEmptySportEntry(type).tie_breakers,
                match_duration_minutes: String(
                    template?.match_duration_minutes ?? 60,
                ),
                sport_venue: template?.default_venue ?? '',
            };
        }),
        culturals: (data.selected_culturals ?? []).map(
            (type) =>
                data.culturals.find((entry) => entry.cultural_type === type) ??
                createEmptyCulturalEntry(type),
        ),
    };
}

function placementPointsPayload(
    points: PlacementPointsInput | null | undefined,
): PlacementPointsInput | null | undefined {
    if (points == null) return points;
    const configured = Object.fromEntries(
        Object.entries(points).filter(([, value]) => value !== ''),
    );
    return Object.keys(configured).length ? configured : null;
}

export function createEmptyCulturalEntry(
    culturalType = '',
): EventFormCulturalEntry {
    return {
        id: null,
        cultural_type: culturalType,
        venue: '',
        schedule: '',
        max_slots: '',
        rules_guidelines: '',
        rubrics: [],
    };
}

export function createEmptyCustomCategoryEntry(
    categoryName = '',
): EventFormCulturalEntry {
    return {
        id: null,
        cultural_type: categoryName,
        venue: '',
        schedule: '',
        max_slots: '10',
        rules_guidelines: '',
        rubrics: [
            { name: 'Technical Execution & Accuracy', weight: '50' },
            { name: 'Completeness & Functionality', weight: '30' },
            { name: 'Presentation & Documentation', weight: '20' },
        ],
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

export function includesCustomSection(
    category: string,
    competitionKind: string,
): boolean {
    return (
        category === 'competition' &&
        CUSTOM_KINDS.includes(competitionKind as CompetitionKind)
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
            ...(includesCustomSection(category, competitionKind)
                ? (['custom'] as const)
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

    if (
        !context.visibleSections.includes('cultural') &&
        !context.visibleSections.includes('custom')
    ) {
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
        collaborator_ids: JSON.stringify(data.collaborator_ids ?? []),
        collaborator_duties: JSON.stringify(data.collaborator_duties ?? {}),
        competition_kind:
            data.category === 'competition' ? data.competition_kind : '',
    };

    if (!context.visibleSections.includes('sports')) {
        delete payload.games_start_date;
    } else if (data.games_start_date !== undefined) {
        payload.games_start_date = data.games_start_date || null;
    }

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
            ...(sport.placement_points !== undefined
                ? {
                      placement_points: placementPointsPayload(
                          sport.placement_points,
                      ),
                  }
                : {}),
            format: sport.format,
            sport_venue: sport.sport_venue || null,
            schedule: sport.schedule || null,
            officials: sport.officials || null,
            bracket_format: sport.bracket_format || null,
            rules_guidelines: sport.rules_guidelines || '',
            ...(sport.bracket_format === 'swiss' && sport.swiss
                ? {
                      swiss: {
                          round_count: sport.swiss.round_count,
                          max_players: sport.swiss.max_players,
                          win_points: sport.swiss.win_points,
                          draw_points: sport.swiss.draw_points,
                          loss_points: sport.swiss.loss_points,
                          bye_points: sport.swiss.bye_points,
                          tie_breakers: sport.swiss.tie_breakers,
                          time_control: sport.swiss.time_control,
                          round_schedule: sport.swiss.round_schedule,
                          ...(sport.swiss.revision != null
                              ? { revision: sport.swiss.revision }
                              : {}),
                      },
                  }
                : {}),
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

    if (
        !context.visibleSections.includes('cultural') &&
        !context.visibleSections.includes('custom')
    ) {
        delete payload.culturals;
    } else if (context.visibleSections.includes('custom')) {
        payload.culturals = data.culturals.map((cultural) => {
            const category = {
                id: cultural.id,
                cultural_type: cultural.cultural_type,
                ...(cultural.placement_points !== undefined
                    ? {
                          placement_points: placementPointsPayload(
                              cultural.placement_points,
                          ),
                      }
                    : {}),
                venue: cultural.venue || null,
                schedule: cultural.schedule || null,
                ...(cultural.competition_format !== undefined
                    ? { competition_format: cultural.competition_format }
                    : {}),
                rules_guidelines: cultural.rules_guidelines || '',
            };

            if (cultural.competition_format === 'swiss') {
                return {
                    ...category,
                    ...(cultural.swiss
                        ? {
                              swiss: {
                                  round_count: cultural.swiss.round_count,
                                  max_players: cultural.swiss.max_players,
                                  win_points: cultural.swiss.win_points,
                                  draw_points: cultural.swiss.draw_points,
                                  loss_points: cultural.swiss.loss_points,
                                  bye_points: cultural.swiss.bye_points,
                                  tie_breakers: cultural.swiss.tie_breakers,
                                  time_control: cultural.swiss.time_control,
                                  round_schedule: cultural.swiss.round_schedule,
                                  ...(cultural.swiss.revision != null
                                      ? { revision: cultural.swiss.revision }
                                      : {}),
                              },
                          }
                        : {}),
                };
            }

            return {
                ...category,
                max_slots: cultural.max_slots
                    ? Number(cultural.max_slots)
                    : null,
                rubrics: (cultural.rubrics ?? []).map((rubric) => ({
                    name: rubric.name,
                    weight: rubric.weight !== '' ? Number(rubric.weight) : 0,
                })),
            };
        });
    } else {
        payload.culturals = data.culturals.map((cultural) => ({
            id: cultural.id,
            cultural_type: cultural.cultural_type,
            ...(cultural.placement_points !== undefined
                ? {
                      placement_points: placementPointsPayload(
                          cultural.placement_points,
                      ),
                  }
                : {}),
            venue: cultural.venue || null,
            schedule: cultural.schedule || null,
            ...(cultural.max_slots
                ? { max_slots: Number(cultural.max_slots) }
                : {}),
            ...(cultural.rules_guidelines
                ? { rules_guidelines: cultural.rules_guidelines }
                : {}),
            ...(cultural.rubrics?.length
                ? {
                      rubrics: cultural.rubrics.map((rubric) => ({
                          name: rubric.name,
                          weight: Number(rubric.weight),
                      })),
                  }
                : {}),
        }));
    }

    return payload;
}

export function prepareCompetitionCreatePayload(
    data: EventFormData,
): Record<string, unknown> {
    return prepareCompetitionEditPayload(data);
}

export function prepareCompetitionEditPayload(
    data: EventFormData,
): Record<string, unknown> {
    const payload = stripInactiveFormFields(data);
    if (data.competition_ruleset !== 'cspc_intramurals_2025') {
        delete payload.selected_sports;
        delete payload.selected_culturals;
        return payload;
    }

    payload.enforce_template_selection = true;
    if (includesSportsSection(data.category, data.competition_kind)) {
        payload.sports = (payload.sports as EventFormSportEntry[]).filter(
            (sport) => data.selected_sports?.includes(sport.sport_type),
        );
    } else {
        delete payload.selected_sports;
    }
    if (includesCulturalSection(data.category, data.competition_kind)) {
        payload.culturals = (
            payload.culturals as EventFormCulturalEntry[]
        ).filter((category) =>
            data.selected_culturals?.includes(category.cultural_type),
        );
    } else {
        delete payload.selected_culturals;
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
        (previousContext.visibleSections.includes('cultural') ||
            previousContext.visibleSections.includes('custom')) &&
        !nextContext.visibleSections.includes('cultural') &&
        !nextContext.visibleSections.includes('custom')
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

    if (
        !previousContext.visibleSections.includes('custom') &&
        nextContext.visibleSections.includes('custom')
    ) {
        patch.culturals = [createEmptyCustomCategoryEntry()];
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

export function competitionSetupLabel(data: {
    competition_kind?: string | null;
    competition_ruleset?: string | null;
}): string {
    if (data.competition_kind === 'custom')
        return 'Custom Competition — Free Form';
    return data.competition_ruleset === 'cspc_intramurals_2025'
        ? 'SIKLAB / Intramurals'
        : 'Custom Competition — Sports, Cultural, or Both';
}

/** Preserve empty Swiss collections when file-upload forms are encoded as multipart data. */
export function competitionFormDataPayload(
    payload: Record<string, unknown>,
): Record<string, unknown> {
    const result = { ...payload };
    for (const key of ['sports', 'culturals']) {
        const activities = payload[key];
        if (Array.isArray(activities)) {
            result[key] = activities.map((activity) => ({
                ...activity,
                ...(activity.swiss
                    ? { swiss: JSON.stringify(activity.swiss) }
                    : {}),
            }));
        }
    }
    return result;
}
