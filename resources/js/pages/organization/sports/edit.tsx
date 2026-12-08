import { Head, Link, useForm } from '@inertiajs/react';
import { Check, Medal, Scale, Trophy } from 'lucide-react';

import { show } from '@/actions/App/Http/Controllers/Organization/EventController';
import {
    edit,
    index as sportsIndex,
    update,
} from '@/actions/App/Http/Controllers/Organization/SportController';
import AlertError from '@/components/alert-error';
import { GamesStartDateField } from '@/components/competition/games-start-date-field';
import { PlacementPointsSection } from '@/components/competition/placement-points-section';
import { SiklabCategorySelector } from '@/components/competition/siklab-category-selector';
import { EventFormFields } from '@/components/events/event-form-fields';
import type { EventFormData } from '@/components/events/event-form-fields';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOfficerAccess } from '@/hooks/use-officer-access';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import { toDateTimeLocalValue } from '@/lib/event-datetime';
import type {
    EventFormCulturalEntry,
    OfficialSportTemplate,
} from '@/lib/event-form-sections';
import { withOfficialCompetitionEntries } from '@/lib/event-form-sections';
import { competitionSetupLabel } from '@/lib/event-form-sections';
import { competitionFormDataPayload } from '@/lib/event-form-sections';
import {
    createEmptyCulturalEntry,
    createEmptyCustomCategoryEntry,
    createEmptySportEntry,
    prepareCompetitionEditPayload,
} from '@/lib/event-form-sections';
import { isEventCompleted } from '@/lib/event-registration';
import type { PlacementPoints } from '@/lib/placement-points';
import type { SiklabRulesCatalog } from '@/lib/siklab-rules';
import { focusSwissError } from '@/lib/swiss';
import type {
    BreadcrumbItem,
    EventResource,
    OrganizationSummary,
} from '@/types';

interface EditCompetitionProps {
    siklabRulesCatalog: SiklabRulesCatalog;
    event: { data: EventResource };
    categories: string[];
    statuses: string[];
    sportTypes: string[];
    culturalTypes: string[];
    culturalDefaults?: Record<string, Partial<EventFormCulturalEntry>>;
    placementPointDefaults: Record<string, PlacementPoints>;
    officialSportsTemplates: OfficialSportTemplate[];
    competitionKinds: string[];
    competitionKindLabels: Record<string, string>;
    bracketFormats: string[];
    bracketFormatLabels: Record<string, string>;
    departments: Array<{
        code: string;
        label: string;
        programs?: Array<{ code: string; name: string }>;
    }>;
    venues: string[];
    organizations: OrganizationSummary[];
}

export default function EditCompetition({
    event,
    siklabRulesCatalog,
    statuses,
    sportTypes,
    culturalTypes,
    culturalDefaults = {},
    placementPointDefaults,
    officialSportsTemplates,
    competitionKinds,
    competitionKindLabels,
    bracketFormats,
    bracketFormatLabels,
    departments,
    venues,
    organizations,
}: EditCompetitionProps) {
    const current = event.data;
    const concluded = isEventCompleted(current);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Competition', href: sportsIndex.url() },
        { title: current.title, href: show.url(current.id) },
        {
            title: concluded ? 'Reschedule' : 'Edit Competition',
            href: edit.url(current.id),
        },
    ];

    const { data, setData, post, processing, errors, transform } =
        useForm<EventFormData>({
            title: current.title ?? '',
            description: current.description ?? '',
            category: 'competition',
            competition_kind:
                current.competition_kind ?? competitionKinds[0] ?? 'sports',
            competition_ruleset: current.competition_ruleset ?? '',
            overall_scoring_mode: current.overall_scoring_mode ?? '',
            selected_sports: (current.sport_events ?? []).map(
                (sport) => sport.sport_type,
            ),
            selected_culturals: (current.cultural_events ?? []).map(
                (category) => category.cultural_type,
            ),
            is_published: ['published', 'ongoing', 'completed'].includes(
                current.status ?? 'draft',
            ),
            venue: current.venue ?? '',
            location_url: current.location_url ?? '',
            start_datetime: toDateTimeLocalValue(current.start_datetime),
            end_datetime: toDateTimeLocalValue(current.end_datetime),
            games_start_date: current.games_start_date ?? '',
            schedule_mode: current.schedule_mode ?? 'continuous',
            schedule_days: current.schedule_days ?? [],
            registration_deadline: toDateTimeLocalValue(
                current.registration_deadline,
            ),
            max_participants: current.max_participants
                ? String(current.max_participants)
                : '',
            is_featured: current.is_featured,
            attendance_required: current.attendance_required ?? true,
            has_fee: current.fee != null && current.fee > 0,
            fee:
                current.fee != null && current.fee > 0
                    ? String(current.fee)
                    : '',
            fee_exempted_departments: current.fee_exempted_departments ?? [],
            fee_exempted_programs: current.fee_exempted_programs ?? [],
            sports:
                (current.sport_events?.length ?? 0) > 0
                    ? current.sport_events!.map((sport) => ({
                          id: sport.id ?? null,
                          rules_guidelines: sport.rules_guidelines ?? '',
                          swiss: sport.swiss ?? undefined,
                          sport_type: sport.sport_type,
                          placement_points: sport.placement_points,
                          format: sport.format ?? 'team',
                          sport_venue: sport.sport_venue ?? '',
                          schedule: sport.schedule ?? '',
                          officials: sport.officials ?? '',
                          bracket_format: sport.bracket_format ?? '',
                          has_third_place_match:
                              sport.has_third_place_match ?? false,
                          allow_draws: sport.allow_draws ?? true,
                          win_points: String(sport.win_points ?? 3),
                          draw_points: String(sport.draw_points ?? 1),
                          loss_points: String(sport.loss_points ?? 0),
                          tie_breakers: sport.tie_breakers ?? [
                              'head_to_head',
                              'point_diff',
                              'points_for',
                              'wins',
                              'organizer_decision',
                          ],
                          playoff_format: sport.playoff_format ?? 'none',
                          playoff_qualifiers: sport.playoff_qualifiers
                              ? String(sport.playoff_qualifiers)
                              : '',
                          schedule_start_time:
                              sport.schedule_start_time?.slice(0, 5) ?? '08:00',
                          schedule_end_time:
                              sport.schedule_end_time?.slice(0, 5) ?? '18:00',
                          match_duration_minutes: String(
                              sport.match_duration_minutes ?? 60,
                          ),
                          minimum_rest_minutes: String(
                              sport.minimum_rest_minutes ?? 30,
                          ),
                          schedule_venues: sport.schedule_venues ?? [],
                      }))
                    : current.sport_event
                      ? [
                            {
                                id: current.sport_event.id ?? null,
                                sport_type: current.sport_event.sport_type,
                                placement_points:
                                    current.sport_event.placement_points,
                                format: current.sport_event.format ?? 'team',
                                sport_venue:
                                    current.sport_event.sport_venue ?? '',
                                schedule: current.sport_event.schedule ?? '',
                                officials: current.sport_event.officials ?? '',
                                bracket_format:
                                    current.sport_event.bracket_format ?? '',
                                has_third_place_match:
                                    current.sport_event.has_third_place_match ??
                                    false,
                                allow_draws:
                                    current.sport_event.allow_draws ?? true,
                                win_points: String(
                                    current.sport_event.win_points ?? 3,
                                ),
                                draw_points: String(
                                    current.sport_event.draw_points ?? 1,
                                ),
                                loss_points: String(
                                    current.sport_event.loss_points ?? 0,
                                ),
                                tie_breakers: current.sport_event
                                    .tie_breakers ?? [
                                    'head_to_head',
                                    'point_diff',
                                    'points_for',
                                    'wins',
                                    'organizer_decision',
                                ],
                                playoff_format:
                                    current.sport_event.playoff_format ??
                                    'none',
                                playoff_qualifiers: current.sport_event
                                    .playoff_qualifiers
                                    ? String(
                                          current.sport_event
                                              .playoff_qualifiers,
                                      )
                                    : '',
                                schedule_start_time:
                                    current.sport_event.schedule_start_time?.slice(
                                        0,
                                        5,
                                    ) ?? '08:00',
                                schedule_end_time:
                                    current.sport_event.schedule_end_time?.slice(
                                        0,
                                        5,
                                    ) ?? '18:00',
                                match_duration_minutes: String(
                                    current.sport_event
                                        .match_duration_minutes ?? 60,
                                ),
                                minimum_rest_minutes: String(
                                    current.sport_event.minimum_rest_minutes ??
                                        30,
                                ),
                                schedule_venues:
                                    current.sport_event.schedule_venues ?? [],
                            },
                        ]
                      : [createEmptySportEntry()],
            culturals:
                (current.cultural_events?.length ?? 0) > 0
                    ? current.cultural_events!.map((cultural) => ({
                          id: cultural.id ?? null,
                          competition_format:
                              cultural.competition_format ?? 'judged',
                          swiss: cultural.swiss
                              ? {
                                    ...cultural.swiss,
                                    revision: cultural.swiss.revision ?? 0,
                                }
                              : undefined,
                          cultural_type: cultural.cultural_type,
                          placement_points: cultural.placement_points,
                          venue: cultural.venue ?? '',
                          schedule: cultural.schedule ?? '',
                          max_slots:
                              cultural.max_slots != null
                                  ? String(cultural.max_slots)
                                  : '',
                          rules_guidelines: cultural.rules_guidelines ?? '',
                          rubrics:
                              cultural.rubrics && cultural.rubrics.length > 0
                                  ? cultural.rubrics.map((r) => ({
                                        name: r.name,
                                        weight: String(r.weight),
                                    }))
                                  : (culturalDefaults[cultural.cultural_type]
                                        ?.rubrics ?? []),
                      }))
                    : current.cultural_event
                      ? [
                            {
                                id: current.cultural_event.id ?? null,
                                cultural_type:
                                    current.cultural_event.cultural_type,
                                placement_points:
                                    current.cultural_event.placement_points,
                                venue: current.cultural_event.venue ?? '',
                                schedule: current.cultural_event.schedule ?? '',
                                max_slots:
                                    current.cultural_event.max_slots != null
                                        ? String(
                                              current.cultural_event.max_slots,
                                          )
                                        : '',
                                rules_guidelines:
                                    current.cultural_event.rules_guidelines ??
                                    '',
                                rubrics:
                                    current.cultural_event.rubrics &&
                                    current.cultural_event.rubrics.length > 0
                                        ? current.cultural_event.rubrics.map(
                                              (r) => ({
                                                  name: r.name,
                                                  weight: String(r.weight),
                                              }),
                                          )
                                        : (culturalDefaults[
                                              current.cultural_event
                                                  .cultural_type
                                          ]?.rubrics ?? []),
                            },
                        ]
                      : [
                            current.competition_kind === 'custom'
                                ? createEmptyCustomCategoryEntry()
                                : createEmptyCulturalEntry(
                                      culturalTypes[0] ?? '',
                                  ),
                        ],
            restrict_departments: current.is_open_to_all_departments === false,
            allowed_departments: current.allowed_departments ?? [],
            allowed_programs: current.allowed_programs ?? [],
            collaborator_duties: current.collaborator_duties ?? {},
            collaborator_ids:
                current.collaborators?.map((organization) => organization.id) ??
                [],
            banner_image: null,
        });

    const setDataMany = (patch: Partial<EventFormData>) => {
        Object.entries(patch).forEach(([key, value]) => {
            setData(
                key as keyof EventFormData,
                value as EventFormData[keyof EventFormData],
            );
        });
    };

    const { can } = useOfficerAccess();
    const canManageCompetition = can('sports');
    transform((formData) => {
        const stripped = prepareCompetitionEditPayload(
            withOfficialCompetitionEntries(formData, officialSportsTemplates),
        );

        const payload = competitionFormDataPayload({
            ...stripped,
            category: 'competition',
            is_featured: stripped.is_featured ? '1' : '0',
            is_published:
                current.verification_status === 'verified' && stripped.is_published
                    ? '1'
                    : '0',
            submit_for_verification: formData.submit_for_verification ? '1' : '0',
            attendance_required: stripped.attendance_required ? '1' : '0',
            restrict_departments: stripped.restrict_departments ? '1' : '0',
            allowed_departments: stripped.restrict_departments
                ? stripped.allowed_departments
                : [],
            allowed_programs: stripped.restrict_departments
                ? (stripped.allowed_programs ?? [])
                : [],
            fee: stripped.has_fee && stripped.fee !== '' ? stripped.fee : '',
            fee_exempted_departments: stripped.has_fee
                ? (stripped.fee_exempted_departments ?? [])
                : [],
            fee_exempted_programs: stripped.has_fee
                ? (stripped.fee_exempted_programs ?? [])
                : [],
            _method: 'put',
        });
        if (!canManageCompetition) {
            for (const key of [
                'sports',
                'sport_type',
                'sport_format',
                'sport_venue',
                'sport_schedule',
                'sport_officials',
                'bracket_format',
                'culturals',
                'cultural_contests',
                'cultural_contest_mechanics',
                'cultural_judging_criteria',
                'cultural_venue',
                'cultural_judges',
                'cultural_performance_schedule',
                'selected_sports',
                'selected_culturals',
                'enforce_template_selection',
                'games_start_date',
                'declared_teams',
            ]) {
                delete (payload as Record<string, unknown>)[key];
            }
        }
        return payload;
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(update.url(current.id), {
            forceFormData: true,
            onError: (errors) => focusSwissError(errors),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${current.title}`} />
            <EventWorkspaceLayout event={current}>
                <Card className="border-border">
                    <CardHeader>
                        <CardTitle>
                            {concluded
                                ? 'Reschedule Competition'
                                : 'Edit Competition'}
                        </CardTitle>
                        <p className="text-sm font-medium text-primary">
                            {competitionSetupLabel(current)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {concluded
                                ? 'Postpone, move, or extend this concluded competition. Saving a future end date reopens it.'
                                : 'Update sports, cultural, and competition details.'}
                        </p>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="grid gap-6">
                            <fieldset
                                disabled={processing}
                                className="contents"
                            >
                                {Object.keys(errors).length > 0 && (
                                    <AlertError
                                        title="Please fix the highlighted fields."
                                        errors={Object.values(errors).filter(
                                            (message): message is string =>
                                                typeof message === 'string',
                                        )}
                                    />
                                )}
                                <fieldset
                                    className="contents"
                                    disabled={!canManageCompetition}
                                >
                                    {!concluded &&
                                        data.competition_kind !== 'custom' && (
                                            <div className="space-y-4">
                                                <div className="grid gap-3 sm:grid-cols-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setData(
                                                                'competition_ruleset',
                                                                'cspc_intramurals_2025',
                                                            );
                                                        }}
                                                        className={`rounded-xl border-2 p-4 text-left transition-colors ${
                                                            data.competition_ruleset ===
                                                            'cspc_intramurals_2025'
                                                                ? 'border-primary bg-primary/10'
                                                                : 'border-border/70 hover:bg-muted/30'
                                                        }`}
                                                    >
                                                        <span className="block font-semibold">
                                                            SIKLAB Official
                                                            Rules
                                                        </span>
                                                        <span className="mt-1 block text-xs text-muted-foreground">
                                                            Applies the approved
                                                            CSPC ruleset to this
                                                            competition.
                                                        </span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setData(
                                                                'competition_ruleset',
                                                                '',
                                                            )
                                                        }
                                                        className={`rounded-xl border-2 p-4 text-left transition-colors ${
                                                            data.competition_ruleset ===
                                                            ''
                                                                ? 'border-primary bg-primary/10'
                                                                : 'border-border/70 hover:bg-muted/30'
                                                        }`}
                                                    >
                                                        <span className="block font-semibold">
                                                            Custom Competition
                                                        </span>
                                                        <span className="mt-1 block text-xs text-muted-foreground">
                                                            Keeps this
                                                            competition
                                                            independent of
                                                            SIKLAB-specific
                                                            rules.
                                                        </span>
                                                    </button>
                                                </div>

                                                <div className="space-y-2 rounded-xl border border-border/80 bg-background/50 p-4">
                                                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                                        <Scale className="h-4 w-4 text-amber-500" />
                                                        <span>
                                                            Overall Competition
                                                            Scoring System
                                                        </span>
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setData(
                                                                    'overall_scoring_mode',
                                                                    'placement',
                                                                )
                                                            }
                                                            className={`relative flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                                                                data.overall_scoring_mode ===
                                                                'placement'
                                                                    ? 'border-primary bg-primary/10'
                                                                    : 'border-border/70 hover:bg-muted/30'
                                                            }`}
                                                        >
                                                            <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <span className="text-xs font-semibold">
                                                                        Placement-Based
                                                                        (Points)
                                                                    </span>
                                                                    {data.overall_scoring_mode ===
                                                                        'placement' && (
                                                                        <Check className="h-3.5 w-3.5 text-primary" />
                                                                    )}
                                                                </div>
                                                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                                                    Ranks
                                                                    overall
                                                                    standings by
                                                                    accumulated
                                                                    placement
                                                                    points.
                                                                </p>
                                                            </div>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setData(
                                                                    'overall_scoring_mode',
                                                                    'medals',
                                                                )
                                                            }
                                                            className={`relative flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                                                                data.overall_scoring_mode ===
                                                                'medals'
                                                                    ? 'border-primary bg-primary/10'
                                                                    : 'border-border/70 hover:bg-muted/30'
                                                            }`}
                                                        >
                                                            <Medal className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <span className="text-xs font-semibold">
                                                                        By
                                                                        Medals
                                                                        (Gold /
                                                                        Silver /
                                                                        Bronze)
                                                                    </span>
                                                                    {data.overall_scoring_mode ===
                                                                        'medals' && (
                                                                        <Check className="h-3.5 w-3.5 text-primary" />
                                                                    )}
                                                                </div>
                                                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                                                    Ranks
                                                                    overall
                                                                    standings by
                                                                    Gold,
                                                                    Silver, and
                                                                    Bronze
                                                                    medals.
                                                                </p>
                                                            </div>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    {!concluded &&
                                        data.competition_ruleset ===
                                            'cspc_intramurals_2025' && (
                                            <SiklabCategorySelector
                                                catalog={siklabRulesCatalog}
                                                competitionKind={
                                                    data.competition_kind
                                                }
                                                selection={{
                                                    selected_sports:
                                                        data.selected_sports ??
                                                        [],
                                                    selected_culturals:
                                                        data.selected_culturals ??
                                                        [],
                                                }}
                                                onChange={(selection) =>
                                                    setDataMany(selection)
                                                }
                                                errors={errors}
                                            />
                                        )}
                                </fieldset>
                                <GamesStartDateField
                                    data={data}
                                    setData={setData}
                                    errors={errors}
                                    disabled={!canManageCompetition}
                                />
                                {!concluded && (
                                    <PlacementPointsSection
                                        data={data}
                                        setData={setData}
                                        defaults={placementPointDefaults}
                                        templates={officialSportsTemplates}
                                        errors={errors}
                                        disabled={!canManageCompetition}
                                    />
                                )}
                                <EventFormFields
                                    hideCustomEventSections={
                                        data.competition_ruleset ===
                                        'cspc_intramurals_2025'
                                    }
                                    eventId={current.id}
                                    data={data}
                                    setData={setData}
                                    setDataMany={setDataMany}
                                    errors={errors}
                                    categories={['competition']}
                                    statuses={statuses}
                                    sportTypes={
                                        data.competition_ruleset
                                            ? sportTypes.filter(
                                                  (type) =>
                                                      type !== 'Chess (Open)',
                                              )
                                            : sportTypes
                                    }
                                    culturalTypes={culturalTypes}
                                    culturalDefaults={culturalDefaults}
                                    competitionKinds={competitionKinds}
                                    competitionKindLabels={
                                        competitionKindLabels
                                    }
                                    bracketFormats={bracketFormats}
                                    bracketFormatLabels={bracketFormatLabels}
                                    departments={departments}
                                    venues={venues}
                                    organizations={organizations}
                                    lockCategory
                                    rescheduleOnly={concluded}
                                    initialBannerUrl={current.banner_image}
                                    verificationStatus={current.verification_status}
                                    verificationRemarks={current.verification_remarks}
                                    hasProposal={current.has_proposal}
                                />
                                <div className="flex justify-end gap-3 border-t border-border pt-6">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        asChild
                                    >
                                        <Link href={show.url(current.id)}>
                                            Cancel
                                        </Link>
                                    </Button>
                                    <Button type="submit" disabled={processing}>
                                        {processing
                                            ? 'Saving...'
                                            : concluded
                                              ? 'Save schedule'
                                              : 'Save Changes'}
                                    </Button>
                                </div>
                            </fieldset>
                        </form>
                    </CardContent>
                </Card>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
