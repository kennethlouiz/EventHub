import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    Compass,
    Info,
    Layers,
    Medal,
    Pencil,
    Plus,
    RotateCcw,
    Scale,
    Sparkles,
    Trash2,
    Trophy,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';

import {
    create,
    index as sportsIndex,
    store,
} from '@/actions/App/Http/Controllers/Organization/SportController';
import AlertError from '@/components/alert-error';
import { CompetitionTeamAvatar, CompetitionTeamAvatarInput } from '@/components/competition/competition-team-avatar';
import { GamesStartDateField } from '@/components/competition/games-start-date-field';
import { PlacementPointsSection } from '@/components/competition/placement-points-section';
import { SiklabCategorySelector } from '@/components/competition/siklab-category-selector';
import { EventCreationConfirmationModal } from '@/components/events/event-creation-confirmation-modal';
import { EventDraftRecovery } from '@/components/events/event-draft-recovery';
import { EventFormCulturalSection } from '@/components/events/event-form-cultural-section';
import { EventFormCustomCategoriesSection } from '@/components/events/event-form-custom-categories-section';
import { EventFormFields } from '@/components/events/event-form-fields';
import type { EventFormData } from '@/components/events/event-form-fields';
import { EventFormSportsSection } from '@/components/events/event-form-sports-section';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DEPARTMENT_HEX_COLORS } from '@/config/department-colors';
import { useEventDraft } from '@/hooks/use-event-draft';
import AppLayout from '@/layouts/app-layout';
import type { EventFormCulturalEntry, OfficialSportTemplate } from '@/lib/event-form-sections';
import { withOfficialCompetitionEntries } from '@/lib/event-form-sections';
import { competitionFormDataPayload } from '@/lib/event-form-sections';
import {
    createEmptyCustomCategoryEntry,
    prepareCompetitionCreatePayload,
} from '@/lib/event-form-sections';
import type { PlacementPoints } from '@/lib/placement-points';
import type { SiklabRulesCatalog } from '@/lib/siklab-rules';
import { focusSwissError } from '@/lib/swiss';
import type { BreadcrumbItem, OrganizationSummary } from '@/types';

interface DeclaredTeamInput {
    name: string;
    code?: string;
    color?: string;
    department?: string;
    avatar?: File | null;
}

const CSPC_COLLEGE_PRESETS: DeclaredTeamInput[] = [
    {
        name: 'College of Engineering and Architecture (CEA)',
        code: 'CEA',
        color: DEPARTMENT_HEX_COLORS.CEA,
        department: 'CEA',
    },
    {
        name: 'College of Computer Studies (CCS)',
        code: 'CCS',
        color: DEPARTMENT_HEX_COLORS.CCS,
        department: 'CCS',
    },
    {
        name: 'College of Health Sciences (CHS)',
        code: 'CHS',
        color: DEPARTMENT_HEX_COLORS.CHS,
        department: 'CHS',
    },
    {
        name: 'College of Tourism, Hospitality and Business Management (CTHBM)',
        code: 'CTHBM',
        color: DEPARTMENT_HEX_COLORS.CTHBM,
        department: 'CTHBM',
    },
    {
        name: 'College of Technological and Developmental Education (CTDE)',
        code: 'CTDE',
        color: DEPARTMENT_HEX_COLORS.CTDE,
        department: 'CTDE',
    },
    {
        name: 'College of Arts and Sciences (CAS)',
        code: 'CAS',
        color: DEPARTMENT_HEX_COLORS.CAS,
        department: 'CAS',
    },
    {
        name: 'Buhi Campus',
        code: 'BUHI',
        color: DEPARTMENT_HEX_COLORS.BUHI,
        department: 'BUHI',
    },
];

const PRESET_COLORS = [
    { label: 'CEA (Slate Gray)', hex: DEPARTMENT_HEX_COLORS.CEA },
    { label: 'CCS (Yellow)', hex: DEPARTMENT_HEX_COLORS.CCS },
    { label: 'CHS (Violet)', hex: DEPARTMENT_HEX_COLORS.CHS },
    { label: 'CTHBM (Green)', hex: DEPARTMENT_HEX_COLORS.CTHBM },
    { label: 'CTDE (Blue)', hex: DEPARTMENT_HEX_COLORS.CTDE },
    { label: 'CAS (Red)', hex: DEPARTMENT_HEX_COLORS.CAS },
    { label: 'BUHI (Pink)', hex: DEPARTMENT_HEX_COLORS.BUHI },
];

interface CreateCompetitionProps {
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
    siklabRulesCatalog: SiklabRulesCatalog;
}

export default function CreateCompetition({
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
    siklabRulesCatalog,
}: CreateCompetitionProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Competition', href: sportsIndex.url() },
        { title: 'Create Competition', href: create.url() },
    ];

    const [showConfirmModal, setShowConfirmModal] = useState(false);

    // Declared teams start blank by default until preset is loaded or custom teams added
    const [declaredTeams, setDeclaredTeams] = useState<DeclaredTeamInput[]>([]);
    const [editingTeamIndex, setEditingTeamIndex] = useState<number | null>(
        null,
    );

    const [newTeamName, setNewTeamName] = useState('');
    const [newTeamCode, setNewTeamCode] = useState('');
    const [newTeamColor, setNewTeamColor] = useState('#3b82f6');
    const [newTeamDepartment, setNewTeamDepartment] = useState('');
    const [newTeamAvatar, setNewTeamAvatar] = useState<File | null>(null);

    const [rulesetSelection, setRulesetSelection] = useState<
        'siklab' | 'custom' | 'free_form' | null
    >(null);

    const handleStartEdit = (index: number) => {
        const team = declaredTeams[index];
        if (!team) return;
        setEditingTeamIndex(index);
        setNewTeamName(team.name);
        setNewTeamCode(team.code ?? '');
        setNewTeamColor(team.color ?? '#3b82f6');
        setNewTeamDepartment(team.department ?? '');
        setNewTeamAvatar(team.avatar ?? null);
    };

    const handleCancelEdit = () => {
        setEditingTeamIndex(null);
        setNewTeamName('');
        setNewTeamCode('');
        setNewTeamColor('#3b82f6');
        setNewTeamDepartment('');
        setNewTeamAvatar(null);
    };

    const handleSaveEdit = () => {
        if (editingTeamIndex === null) return;
        const trimmed = newTeamName.trim();
        if (!trimmed) return;

        const isDuplicate = declaredTeams.some(
            (t, i) =>
                i !== editingTeamIndex &&
                t.name.toLowerCase() === trimmed.toLowerCase(),
        );
        if (isDuplicate) return;

        setDeclaredTeams((prev) =>
            prev.map((team, i) =>
                i === editingTeamIndex
                    ? {
                          ...team,
                          name: trimmed,
                          code: newTeamCode.trim().toUpperCase() || undefined,
                          color: newTeamColor,
                          avatar: newTeamAvatar,
                          department:
                              newTeamDepartment.trim().toUpperCase() ||
                              undefined,
                      }
                    : team,
            ),
        );
        handleCancelEdit();
    };

    const handleAddTeam = () => {
        const trimmed = newTeamName.trim();
        if (!trimmed) return;
        if (
            declaredTeams.some(
                (t) => t.name.toLowerCase() === trimmed.toLowerCase(),
            )
        ) {
            return;
        }

        setDeclaredTeams((prev) => [
            ...prev,
            {
                name: trimmed,
                code: newTeamCode.trim().toUpperCase() || undefined,
                color: newTeamColor,
                avatar: newTeamAvatar,
                department: newTeamDepartment.trim().toUpperCase() || undefined,
            },
        ]);
        setNewTeamName('');
        setNewTeamCode('');
        setNewTeamDepartment('');
        setNewTeamAvatar(null);
    };

    const handleRemoveTeam = (index: number) => {
        setDeclaredTeams((prev) => prev.filter((_, i) => i !== index));
        if (editingTeamIndex === index) {
            handleCancelEdit();
        } else if (editingTeamIndex !== null && editingTeamIndex > index) {
            setEditingTeamIndex(editingTeamIndex - 1);
        }
    };

    const applyCollegePreset = () => {
        setDeclaredTeams(CSPC_COLLEGE_PRESETS);
        handleCancelEdit();
    };

    const handleClearTeams = () => {
        setDeclaredTeams([]);
        handleCancelEdit();
    };

    const { data, setData, post, processing, errors, transform } =
        useForm<EventFormData>({
            title: '',
            description: '',
            category: 'competition',
            competition_kind: '',
            competition_ruleset: '',
            overall_scoring_mode: '',
            selected_sports: [],
            selected_culturals: [],
            is_published: false,
            venue: '',
            start_datetime: '',
            end_datetime: '',
            games_start_date: '',
            schedule_mode: 'continuous',
            schedule_days: [],
            registration_deadline: '',
            max_participants: '',
            is_featured: false,
            attendance_required: false,
            has_fee: false,
            fee: '',
            fee_exempted_departments: [],
            fee_exempted_programs: [],
            sports: [],
            culturals: [],
            restrict_departments: false,
            allowed_departments: [],
            allowed_programs: [],
            collaborator_ids: [],
            collaborator_duties: {},
            banner_image: null,
            declared_teams: [],
        });

    const draft = useEventDraft('competition', {
        form: data,
        declaredTeams,
        editingTeamIndex,
        newTeamName,
        newTeamCode,
        newTeamColor,
        newTeamDepartment,
        newTeamAvatar,
        rulesetSelection,
    }, (saved) => {
        setData(saved.form);
        setDeclaredTeams(saved.declaredTeams);
        setEditingTeamIndex(saved.editingTeamIndex);
        setNewTeamName(saved.newTeamName);
        setNewTeamCode(saved.newTeamCode);
        setNewTeamColor(saved.newTeamColor);
        setNewTeamDepartment(saved.newTeamDepartment);
        setNewTeamAvatar(saved.newTeamAvatar);
        setRulesetSelection(saved.rulesetSelection);
    }, (saved) => saved.declaredTeams.every((team) => typeof team.name === 'string' && (team.avatar == null || team.avatar instanceof File))
        && (saved.newTeamAvatar === null || saved.newTeamAvatar instanceof File)
        && (saved.editingTeamIndex === null || (Number.isInteger(saved.editingTeamIndex) && saved.editingTeamIndex >= 0 && saved.editingTeamIndex < saved.declaredTeams.length))
        && [null, 'siklab', 'custom', 'free_form'].includes(saved.rulesetSelection));

    const setDataMany = (patch: Partial<EventFormData>) => {
        Object.entries(patch).forEach(([key, value]) => {
            setData(
                key as keyof EventFormData,
                value as EventFormData[keyof EventFormData],
            );
        });
    };

    transform((formData) => {
        const stripped = prepareCompetitionCreatePayload(withOfficialCompetitionEntries(formData, officialSportsTemplates));
        const includesSportsMode =
            formData.competition_kind === 'sports' ||
            formData.competition_kind === 'sports_and_cultural';
        const includesCulturalMode =
            formData.competition_kind === 'cultural' ||
            formData.competition_kind === 'sports_and_cultural';
        const isSiklabRuleset =
            formData.competition_ruleset === 'cspc_intramurals_2025';

        return competitionFormDataPayload({
            ...stripped,
            category: 'competition',
            overall_scoring_mode:
                formData.competition_kind === 'custom'
                    ? ''
                    : (formData.overall_scoring_mode ?? ''),
            enforce_template_selection: isSiklabRuleset ? '1' : '0',
            selected_sports:
                isSiklabRuleset && includesSportsMode
                    ? (formData.selected_sports ?? [])
                    : undefined,
            selected_culturals:
                isSiklabRuleset && includesCulturalMode
                    ? (formData.selected_culturals ?? [])
                    : undefined,
            is_featured: stripped.is_featured ? '1' : '0',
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
            declared_teams:
                formData.competition_kind === 'custom' ||
                (!isSiklabRuleset &&
                    !includesCulturalMode &&
                    formData.sports.every(
                        (sport) => sport.bracket_format === 'swiss',
                    ))
                    ? []
                    : declaredTeams.map((t) => ({
                          name: t.name,
                          code: t.code || null,
                          color: t.color || '#3b82f6',
                          department: t.department || null,
                          avatar: t.avatar ?? null,
                      })),
        });
    });

    const selectedSports = data.selected_sports ?? [];
    const selectedCulturals = data.selected_culturals ?? [];

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setShowConfirmModal(true);
    };

    const handleConfirmedSubmit = () => {
        post(store.url(), {
            forceFormData: true,
            onSuccess: () => draft.finish(),
            onError: (errors) => {
                setShowConfirmModal(false);
                setTimeout(() => focusSwissError(errors), 100);
            },
        });
    };

    const isSports =
        data.competition_kind === 'sports' ||
        data.competition_kind === 'sports_and_cultural';
    const isCultural =
        data.competition_kind === 'cultural' ||
        data.competition_kind === 'sports_and_cultural';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Competition" />
            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href={sportsIndex.url()}>
                            <ArrowLeft className="h-5 w-5" />
                        </Link>
                    </Button>
                    <div>
                        <h2 className="text-3xl font-bold tracking-tight">
                            Create Competition
                        </h2>
                        <p className="text-muted-foreground">
                            Choose official SIKLAB templates, configure selected
                            activities, or build free-form judged categories.
                        </p>
                    </div>
                </div>

                <EventDraftRecovery draft={draft} />
                <form onSubmit={handleFormSubmit} className="space-y-8" aria-busy={!draft.ready} inert={!draft.ready || Boolean(draft.pending)}>
                    <fieldset disabled={processing} className="contents">
                        {Object.keys(errors).length > 0 && (
                            <AlertError
                                title="Please fix the highlighted fields."
                                errors={Object.values(errors).filter(
                                    (message): message is string =>
                                        typeof message === 'string',
                                )}
                            />
                        )}

                        {/* STEP 1: Select Competition Type */}
                        <Card className="border-primary/20 bg-gradient-to-b from-primary/5 via-background to-background">
                            <CardHeader>
                                <div className="flex items-center gap-2">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                                        1
                                    </span>
                                    <CardTitle>
                                        Choose Competition Type
                                    </CardTitle>
                                </div>
                                <CardDescription>
                                    Choose the setup that matches the
                                    competition you will host.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid gap-3 lg:grid-cols-3">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRulesetSelection('siklab');
                                            setDataMany({
                                                competition_ruleset:
                                                    'cspc_intramurals_2025',
                                                ...(data.competition_kind ===
                                                'custom'
                                                    ? {
                                                          competition_kind: '',
                                                          culturals: [],
                                                      }
                                                    : {}),
                                            });
                                        }}
                                        className={`cursor-pointer rounded-xl border-2 p-4 text-left transition-colors ${
                                            rulesetSelection === 'siklab'
                                                ? 'border-primary bg-primary/10'
                                                : 'border-border/70 hover:bg-muted/30'
                                        }`}
                                    >
                                        <span className="block font-semibold">
                                            SIKLAB / Intramurals
                                        </span>
                                        <span className="mt-1 block text-xs text-muted-foreground">
                                            Provisions the approved sports,
                                            cultural events, rosters, formats,
                                            and scoring rules.
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRulesetSelection('custom');
                                            setDataMany({
                                                competition_ruleset: '',
                                                competition_kind:
                                                    data.competition_kind ===
                                                    'custom'
                                                        ? ''
                                                        : data.competition_kind,
                                                culturals:
                                                    data.competition_kind ===
                                                    'custom'
                                                        ? []
                                                        : data.culturals,
                                            });
                                        }}
                                        className={`cursor-pointer rounded-xl border-2 p-4 text-left transition-colors ${
                                            rulesetSelection === 'custom'
                                                ? 'border-primary bg-primary/10'
                                                : 'border-border/70 hover:bg-muted/30'
                                        }`}
                                    >
                                        <span className="block font-semibold">
                                            Custom Competition — Sports,
                                            Cultural, or Both
                                        </span>
                                        <span className="mt-1 block text-xs text-muted-foreground">
                                            Keeps formats and scoring
                                            configurable without applying
                                            SIKLAB-specific restrictions.
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRulesetSelection('free_form');
                                            setDataMany({
                                                competition_kind: 'custom',
                                                competition_ruleset: '',
                                                overall_scoring_mode: '',
                                                selected_sports: [],
                                                selected_culturals: [],
                                                culturals:
                                                    data.culturals.length > 0
                                                        ? data.culturals
                                                        : [
                                                              createEmptyCustomCategoryEntry(),
                                                          ],
                                            });
                                        }}
                                        className={`relative flex cursor-pointer flex-col rounded-xl border-2 p-4 text-left transition-all ${
                                            data.competition_kind === 'custom'
                                                ? 'border-primary bg-primary/10 shadow-sm'
                                                : 'border-border/70 hover:border-border hover:bg-muted/30'
                                        }`}
                                    >
                                        <div className="mb-2 flex items-center justify-between">
                                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
                                                <Compass className="h-5 w-5" />
                                            </div>
                                            {data.competition_kind ===
                                                'custom' && (
                                                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                                                </div>
                                            )}
                                        </div>
                                        <span className="font-semibold text-foreground">
                                            Custom Competition — Free Form
                                        </span>
                                        <span className="mt-1 text-xs text-muted-foreground">
                                            Use your own category names,
                                            allotted slots, written rules, and
                                            judging rubrics.
                                        </span>
                                    </button>
                                </div>
                                {rulesetSelection !== null &&
                                    rulesetSelection !== 'free_form' && (
                                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setData(
                                                        'competition_kind',
                                                        'sports',
                                                    );
                                                }}
                                                className={`relative flex cursor-pointer flex-col rounded-xl border-2 p-4 text-left transition-all ${
                                                    data.competition_kind ===
                                                    'sports'
                                                        ? 'border-primary bg-primary/10 shadow-sm'
                                                        : 'border-border/70 hover:border-border hover:bg-muted/30'
                                                }`}
                                            >
                                                <div className="mb-2 flex items-center justify-between">
                                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                                                        <Trophy className="h-5 w-5" />
                                                    </div>
                                                    {data.competition_kind ===
                                                        'sports' && (
                                                        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                                                        </div>
                                                    )}
                                                </div>
                                                <span className="font-semibold text-foreground">
                                                    Sports Only
                                                </span>
                                                <span className="mt-1 text-xs text-muted-foreground">
                                                    Includes all official sports
                                                    templates (Basketball,
                                                    Volleyball, Sepak Takraw,
                                                    Chess, etc.)
                                                </span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setData(
                                                        'competition_kind',
                                                        'cultural',
                                                    );
                                                }}
                                                className={`relative flex cursor-pointer flex-col rounded-xl border-2 p-4 text-left transition-all ${
                                                    data.competition_kind ===
                                                    'cultural'
                                                        ? 'border-primary bg-primary/10 shadow-sm'
                                                        : 'border-border/70 hover:border-border hover:bg-muted/30'
                                                }`}
                                            >
                                                <div className="mb-2 flex items-center justify-between">
                                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/10 text-purple-500">
                                                        <Sparkles className="h-5 w-5" />
                                                    </div>
                                                    {data.competition_kind ===
                                                        'cultural' && (
                                                        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                                                        </div>
                                                    )}
                                                </div>
                                                <span className="font-semibold text-foreground">
                                                    Cultural Only
                                                </span>
                                                <span className="mt-1 text-xs text-muted-foreground">
                                                    Includes all official
                                                    cultural & special events
                                                    templates (Vocal Solo, Hip
                                                    Hop, Mr. & Ms. CSPC, etc.)
                                                </span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setData(
                                                        'competition_kind',
                                                        'sports_and_cultural',
                                                    );
                                                }}
                                                className={`relative flex cursor-pointer flex-col rounded-xl border-2 p-4 text-left transition-all ${
                                                    data.competition_kind ===
                                                    'sports_and_cultural'
                                                        ? 'border-primary bg-primary/10 shadow-sm'
                                                        : 'border-border/70 hover:border-border hover:bg-muted/30'
                                                }`}
                                            >
                                                <div className="mb-2 flex items-center justify-between">
                                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                                                        <Layers className="h-5 w-5" />
                                                    </div>
                                                    {data.competition_kind ===
                                                        'sports_and_cultural' && (
                                                        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                                                        </div>
                                                    )}
                                                </div>
                                                <span className="font-semibold text-foreground">
                                                    Sports & Cultural
                                                </span>
                                                <span className="mt-1 text-xs text-muted-foreground">
                                                    Full Intramurals package
                                                    with both sports and
                                                    cultural competition suites.
                                                </span>
                                            </button>
                                        </div>
                                    )}

                                {/* Overall Competition Scoring System (for Sports / Cultural modes) */}
                                {data.competition_kind !== '' &&
                                    data.competition_kind !== 'custom' && (
                                        <div className="space-y-3 rounded-xl border border-border/80 bg-background/50 p-4 shadow-sm md:p-5">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                                        <Scale className="h-4 w-4" />
                                                    </span>
                                                    <h4 className="text-sm font-semibold text-foreground">
                                                        Overall Competition
                                                        Scoring System
                                                    </h4>
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    Choose how overall
                                                    department or team standings
                                                    are ranked across all
                                                    categories in this
                                                    competition.
                                                </p>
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
                                                    className={`relative flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 text-left transition-all ${
                                                        data.overall_scoring_mode ===
                                                        'placement'
                                                            ? 'border-primary bg-primary/10 shadow-xs'
                                                            : 'border-border/70 hover:border-border hover:bg-muted/30'
                                                    }`}
                                                >
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                                                        <Trophy className="h-4 w-4" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-sm font-semibold text-foreground">
                                                                Placement-Based
                                                                (Points)
                                                            </span>
                                                            {data.overall_scoring_mode ===
                                                                'placement' && (
                                                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="mt-1 text-xs text-muted-foreground">
                                                            Ranks overall teams
                                                            by accumulated
                                                            placement points
                                                            (Champion, 1st/2nd
                                                            Runner-Up,
                                                            Participation), with
                                                            medals as
                                                            tie-breaker.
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
                                                    className={`relative flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 text-left transition-all ${
                                                        data.overall_scoring_mode ===
                                                        'medals'
                                                            ? 'border-primary bg-primary/10 shadow-xs'
                                                            : 'border-border/70 hover:border-border hover:bg-muted/30'
                                                    }`}
                                                >
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
                                                        <Medal className="h-4 w-4" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-sm font-semibold text-foreground">
                                                                By Medals (Gold
                                                                / Silver /
                                                                Bronze)
                                                            </span>
                                                            {data.overall_scoring_mode ===
                                                                'medals' && (
                                                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="mt-1 text-xs text-muted-foreground">
                                                            Ranks overall teams
                                                            Olympic-style by
                                                            Gold medals won
                                                            first, followed by
                                                            Silver medals,
                                                            Bronze medals, and
                                                            points as
                                                            tie-breaker.
                                                        </p>
                                                    </div>
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                {data.competition_ruleset ===
                                    'cspc_intramurals_2025' &&
                                    data.competition_kind !== '' && (
                                        <SiklabCategorySelector
                                            catalog={siklabRulesCatalog}
                                            competitionKind={
                                                data.competition_kind
                                            }
                                            selection={{
                                                selected_sports: selectedSports,
                                                selected_culturals:
                                                    selectedCulturals,
                                            }}
                                            onChange={(selection) =>
                                                setDataMany(selection)
                                            }
                                            errors={errors}
                                        />
                                    )}
                                {rulesetSelection === 'free_form' && (
                                    <EventFormCustomCategoriesSection
                                        data={data}
                                        setData={setData}
                                        errors={errors}
                                        venues={venues}
                                    />
                                )}
                                {rulesetSelection === 'custom' &&
                                    data.competition_kind !== '' && (
                                        <div className="space-y-6 rounded-xl border bg-background/50 p-4">
                                            <p className="text-sm text-muted-foreground">
                                                Add the activities you will
                                                host, then configure each one
                                                before creating the competition.
                                                Swiss is available for
                                                individual Chess only.
                                            </p>
                                            {isSports && (
                                                <EventFormSportsSection
                                                    data={data}
                                                    setData={setData}
                                                    errors={errors}
                                                    sportTypes={sportTypes}
                                                    bracketFormats={
                                                        bracketFormats
                                                    }
                                                    bracketFormatLabels={
                                                        bracketFormatLabels
                                                    }
                                                    venues={venues}
                                                />
                                            )}
                                            {isCultural && (
                                                <EventFormCulturalSection
                                                    data={data}
                                                    setData={setData}
                                                    errors={errors}
                                                    culturalTypes={
                                                        culturalTypes
                                                    }
                                                    venues={venues}
                                                    defaults={culturalDefaults}
                                                />
                                            )}
                                        </div>
                                    )}
                            </CardContent>
                        </Card>

                        <GamesStartDateField
                            data={data}
                            setData={setData}
                            errors={errors}
                        />
                        <PlacementPointsSection
                            data={data}
                            setData={setData}
                            defaults={placementPointDefaults}
                            templates={officialSportsTemplates}
                            errors={errors}
                        />
                        {/* STEP 2: Declare Teams First (hidden for Custom Categories mode) */}
                        {data.competition_kind !== 'custom' &&
                            (data.competition_ruleset ===
                                'cspc_intramurals_2025' ||
                                isCultural ||
                                data.sports.some(
                                    (sport) => sport.bracket_format !== 'swiss',
                                )) && (
                                <Card className="border-amber-500/20 bg-gradient-to-b from-amber-500/5 via-background to-background">
                                    <CardHeader>
                                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                            <div className="flex items-center gap-2">
                                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
                                                    2
                                                </span>
                                                <CardTitle>
                                                    Declare Participating Teams
                                                </CardTitle>
                                                {declaredTeams.length > 0 && (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-amber-500/30 text-xs text-amber-600 dark:text-amber-400"
                                                    >
                                                        {declaredTeams.length}{' '}
                                                        {declaredTeams.length ===
                                                        1
                                                            ? 'Team'
                                                            : 'Teams'}
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={applyCollegePreset}
                                                    className="h-8 cursor-pointer gap-1.5 rounded-lg border-amber-500/40 text-xs font-medium hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400"
                                                >
                                                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                                                    Preset: CSPC Colleges
                                                </Button>
                                                {declaredTeams.length > 0 && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={
                                                            handleClearTeams
                                                        }
                                                        className="h-8 cursor-pointer gap-1 rounded-lg text-xs text-muted-foreground hover:text-destructive"
                                                        title="Clear all declared teams"
                                                    >
                                                        <RotateCcw className="h-3.5 w-3.5" />
                                                        Clear All
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                        <CardDescription>
                                            Declare the participating teams for
                                            this competition (e.g. College of
                                            Computer Studies, CEA, etc.).
                                            Tournament brackets and team
                                            standings will only use these
                                            declared teams.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        {/* Empty state or Declared Teams List */}
                                        {declaredTeams.length === 0 ? (
                                            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-amber-500/30 bg-amber-500/5 p-8 text-center">
                                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                                    <Users className="h-6 w-6" />
                                                </div>
                                                <h4 className="mt-3 text-sm font-semibold text-foreground">
                                                    No Official Teams Declared
                                                    Yet
                                                </h4>
                                                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                                                    Tournament brackets and
                                                    event rosters can only use
                                                    declared teams. You can load
                                                    the official CSPC Colleges
                                                    preset, or add custom teams
                                                    below.
                                                </p>
                                                <Button
                                                    type="button"
                                                    onClick={applyCollegePreset}
                                                    className="mt-4 cursor-pointer gap-2 bg-amber-600 font-medium text-white shadow-sm hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600"
                                                >
                                                    <Sparkles className="h-4 w-4" />
                                                    Load CSPC Colleges Preset (7
                                                    Teams)
                                                </Button>
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                    <span>
                                                        Declared Teams (
                                                        {declaredTeams.length}):
                                                        Click{' '}
                                                        <Pencil className="mx-0.5 inline h-3 w-3 text-amber-600 dark:text-amber-400" />{' '}
                                                        to edit team details and avatar.
                                                    </span>
                                                </div>
                                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                                    {declaredTeams.map(
                                                        (team, index) => {
                                                            const isEditingThis =
                                                                editingTeamIndex ===
                                                                index;
                                                            return (
                                                                <div
                                                                    key={`${team.name}-${index}`}
                                                                    className={`group relative flex items-center justify-between gap-3 rounded-xl border p-3 transition-all ${
                                                                        isEditingThis
                                                                            ? 'border-amber-500 bg-amber-500/10 shadow-sm ring-2 ring-amber-500/40'
                                                                            : 'border-border/80 bg-background/80 hover:border-border hover:bg-muted/20'
                                                                    }`}
                                                                >
                                                                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                                                        <CompetitionTeamAvatar
                                                                            name={team.name}
                                                                            code={team.code}
                                                                            color={team.color}
                                                                            file={team.avatar}
                                                                        />
                                                                        <div className="min-w-0 flex-1">
                                                                            <span
                                                                                className="block truncate text-xs font-semibold text-foreground"
                                                                                title={
                                                                                    team.name
                                                                                }
                                                                            >
                                                                                {
                                                                                    team.name
                                                                                }
                                                                            </span>
                                                                            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                                                                                {team.code && (
                                                                                    <span className="font-mono font-medium text-foreground/80">
                                                                                        {
                                                                                            team.code
                                                                                        }
                                                                                    </span>
                                                                                )}
                                                                                {team.department &&
                                                                                    team.department !==
                                                                                        team.code && (
                                                                                        <span>
                                                                                            •{' '}
                                                                                            {
                                                                                                team.department
                                                                                            }
                                                                                        </span>
                                                                                    )}
                                                                                {isEditingThis && (
                                                                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                                                                        •
                                                                                        Editing...
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                            <InputError className="mt-1 text-xs" message={(errors as Record<string, string | undefined>)[`declared_teams.${index}.avatar`]} />
                                                                        </div>
                                                                    </div>

                                                                    <div className="flex shrink-0 items-center gap-1">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                handleStartEdit(
                                                                                    index,
                                                                                )
                                                                            }
                                                                            className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                                                                                isEditingThis
                                                                                    ? 'bg-amber-500 text-white'
                                                                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                                                            }`}
                                                                            title="Edit team"
                                                                        >
                                                                            <Pencil className="h-3.5 w-3.5" />
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                handleRemoveTeam(
                                                                                    index,
                                                                                )
                                                                            }
                                                                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                                                                            title="Remove team"
                                                                        >
                                                                            <Trash2 className="h-3.5 w-3.5" />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            );
                                                        },
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Add / Edit team inputs */}
                                        <div className="space-y-3 rounded-xl border border-border/80 bg-background/50 p-4">
                                            {editingTeamIndex !== null && (
                                                <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-100">
                                                    <div className="flex items-center gap-2">
                                                        <Pencil className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                                                        <span>
                                                            Editing team #
                                                            {editingTeamIndex +
                                                                1}
                                                            :{' '}
                                                            <strong className="font-semibold">
                                                                {
                                                                    declaredTeams[
                                                                        editingTeamIndex
                                                                    ]?.name
                                                                }
                                                            </strong>
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={
                                                            handleCancelEdit
                                                        }
                                                        className="cursor-pointer text-xs text-amber-700 underline hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-100"
                                                    >
                                                        Cancel editing
                                                    </button>
                                                </div>
                                            )}

                                            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-12">
                                                <div className="grid gap-1.5 sm:col-span-5">
                                                    <Label
                                                        htmlFor="new-team-name"
                                                        className="text-xs"
                                                    >
                                                        Team Name
                                                    </Label>
                                                    <Input
                                                        id="new-team-name"
                                                        value={newTeamName}
                                                        onChange={(e) =>
                                                            setNewTeamName(
                                                                e.target.value,
                                                            )
                                                        }
                                                        onKeyDown={(e) => {
                                                            if (
                                                                e.key ===
                                                                'Enter'
                                                            ) {
                                                                e.preventDefault();
                                                                if (
                                                                    editingTeamIndex !==
                                                                    null
                                                                ) {
                                                                    handleSaveEdit();
                                                                } else {
                                                                    handleAddTeam();
                                                                }
                                                            }
                                                        }}
                                                        placeholder="e.g. CCS, CEA, CAS, Buhi..."
                                                    />
                                                </div>
                                                <div className="grid gap-1.5 sm:col-span-2">
                                                    <Label
                                                        htmlFor="new-team-code"
                                                        className="text-xs"
                                                    >
                                                        Code / Tag
                                                    </Label>
                                                    <Input
                                                        id="new-team-code"
                                                        value={newTeamCode}
                                                        onChange={(e) =>
                                                            setNewTeamCode(
                                                                e.target.value,
                                                            )
                                                        }
                                                        onKeyDown={(e) => {
                                                            if (
                                                                e.key ===
                                                                'Enter'
                                                            ) {
                                                                e.preventDefault();
                                                                if (
                                                                    editingTeamIndex !==
                                                                    null
                                                                ) {
                                                                    handleSaveEdit();
                                                                } else {
                                                                    handleAddTeam();
                                                                }
                                                            }
                                                        }}
                                                        placeholder="e.g. CCS"
                                                        maxLength={10}
                                                    />
                                                </div>
                                                <div className="grid gap-1.5 sm:col-span-2">
                                                    <Label
                                                        htmlFor="new-team-dept"
                                                        className="text-xs"
                                                    >
                                                        Department (optional)
                                                    </Label>
                                                    <Input
                                                        id="new-team-dept"
                                                        value={
                                                            newTeamDepartment
                                                        }
                                                        onChange={(e) =>
                                                            setNewTeamDepartment(
                                                                e.target.value,
                                                            )
                                                        }
                                                        onKeyDown={(e) => {
                                                            if (
                                                                e.key ===
                                                                'Enter'
                                                            ) {
                                                                e.preventDefault();
                                                                if (
                                                                    editingTeamIndex !==
                                                                    null
                                                                ) {
                                                                    handleSaveEdit();
                                                                } else {
                                                                    handleAddTeam();
                                                                }
                                                            }
                                                        }}
                                                        placeholder="e.g. CCS"
                                                        maxLength={10}
                                                    />
                                                </div>
                                                <div className="grid gap-1.5 sm:col-span-3">
                                                    <Label
                                                        htmlFor="new-team-color"
                                                        className="text-xs"
                                                    >
                                                        Team Color
                                                    </Label>
                                                    <div className="flex items-center gap-2">
                                                        <input
                                                            id="new-team-color"
                                                            type="color"
                                                            value={newTeamColor}
                                                            onChange={(e) =>
                                                                setNewTeamColor(
                                                                    e.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="h-9 w-9 shrink-0 cursor-pointer rounded-md border border-input bg-background p-0.5"
                                                        />
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            {PRESET_COLORS.map(
                                                                (c) => (
                                                                    <button
                                                                        key={
                                                                            c.hex
                                                                        }
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setNewTeamColor(
                                                                                c.hex,
                                                                            )
                                                                        }
                                                                        className={`h-5 w-5 cursor-pointer rounded-full border transition-transform ${
                                                                            newTeamColor.toLowerCase() ===
                                                                            c.hex.toLowerCase()
                                                                                ? 'scale-110 border-white ring-2 ring-primary ring-offset-1'
                                                                                : 'border-border/60 hover:scale-105'
                                                                        }`}
                                                                        style={{
                                                                            backgroundColor:
                                                                                c.hex,
                                                                        }}
                                                                        title={
                                                                            c.label
                                                                        }
                                                                    />
                                                                ),
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <CompetitionTeamAvatarInput
                                                key={editingTeamIndex ?? 'new'}
                                                name={newTeamName}
                                                code={newTeamCode}
                                                color={newTeamColor}
                                                file={newTeamAvatar}
                                                onFileChange={setNewTeamAvatar}
                                                onRemove={() => setNewTeamAvatar(null)}
                                            />
                                            <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-2">
                                                {editingTeamIndex !== null ? (
                                                    <>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={
                                                                handleCancelEdit
                                                            }
                                                            className="cursor-pointer gap-1.5 rounded-lg text-xs"
                                                        >
                                                            <X className="h-3.5 w-3.5" />{' '}
                                                            Cancel
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            onClick={
                                                                handleSaveEdit
                                                            }
                                                            disabled={
                                                                !newTeamName.trim()
                                                            }
                                                            className="cursor-pointer gap-1.5 rounded-lg bg-amber-600 text-xs text-white hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600"
                                                        >
                                                            <Check className="h-3.5 w-3.5" />{' '}
                                                            Save Changes
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        size="sm"
                                                        onClick={handleAddTeam}
                                                        disabled={
                                                            !newTeamName.trim()
                                                        }
                                                        className="cursor-pointer gap-1.5 rounded-lg text-xs"
                                                    >
                                                        <Plus className="h-3.5 w-3.5" />{' '}
                                                        Add Team
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            )}

                        {/* STEP 2/3: Basic Event Details */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center gap-2">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                                        {data.competition_kind === 'custom'
                                            ? 2
                                            : 3}
                                    </span>
                                    <CardTitle>Event Information</CardTitle>
                                </div>
                                <CardDescription>
                                    Main schedule, description, venue, and
                                    attendance settings for this competition.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <EventFormFields
                                    data={data}
                                    setData={setData}
                                    setDataMany={setDataMany}
                                    errors={errors}
                                    categories={['competition']}
                                    statuses={statuses}
                                    sportTypes={sportTypes}
                                    culturalTypes={culturalTypes}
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
                                    isCreate
                                    hideCustomEventSections
                                    hideCompetitionType
                                />
                            </CardContent>
                        </Card>

                        <div className="flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Info className="h-4 w-4 shrink-0 text-primary" />
                                <span>
                                    {data.competition_kind === 'custom'
                                        ? 'On submit, CSPC EventHub will create your custom competition categories with their selected formats, rules, and scoring settings.'
                                        : 'On submit, CSPC EventHub will automatically provision official sports/cultural event templates with rules and bracket engines attached.'}
                                </span>
                            </div>
                            <div className="flex items-center justify-end gap-3">
                                <Button type="button" variant="outline" asChild>
                                    <Link href={sportsIndex.url()}>Cancel</Link>
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-xl px-6"
                                >
                                    {processing
                                        ? 'Creating...'
                                        : 'Create Competition'}
                                </Button>
                            </div>
                        </div>
                    </fieldset>
                </form>

                {/* Double-check Confirmation Review Modal */}
                <EventCreationConfirmationModal
                    open={showConfirmModal}
                    onOpenChange={setShowConfirmModal}
                    onConfirm={handleConfirmedSubmit}
                    processing={processing}
                    data={data}
                    departments={departments}
                    organizations={organizations}
                    isCompetition
                    declaredTeams={declaredTeams}
                    siklabRulesCatalog={siklabRulesCatalog}
                    officialSportsTemplatesCount={selectedSports.length}
                    officialCulturalTemplatesCount={selectedCulturals.length}
                />
            </div>
        </AppLayout>
    );
}
