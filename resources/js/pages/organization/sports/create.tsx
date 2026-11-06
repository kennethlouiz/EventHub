import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    CheckCircle2,
    Compass,
    Info,
    Layers,
    Medal,
    Pencil,
    Plus,
    RotateCcw,
    Scale,
    Search,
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
import { EventCreationConfirmationModal } from '@/components/events/event-creation-confirmation-modal';
import { EventFormCustomCategoriesSection } from '@/components/events/event-form-custom-categories-section';
import { EventFormFields } from '@/components/events/event-form-fields';
import type { EventFormData } from '@/components/events/event-form-fields';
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
import AppLayout from '@/layouts/app-layout';
import {
    createEmptyCustomCategoryEntry,
    stripInactiveFormFields,
} from '@/lib/event-form-sections';
import type { BreadcrumbItem, OrganizationSummary } from '@/types';

interface OfficialSportTemplate {
    sport_type: string;
    format: string;
    bracket_format: string;
    min_players: number;
    max_players: number;
    has_third_place_match: boolean;
    match_duration_minutes: number;
    default_venue: string;
}

interface OfficialCulturalTemplate {
    cultural_type: string;
    category: string;
    criteria_count: number;
    scoring_scale: string;
}

interface DeclaredTeamInput {
    name: string;
    code?: string;
    color?: string;
    department?: string;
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
    officialSportsTemplates?: OfficialSportTemplate[];
    officialCulturalTemplates?: OfficialCulturalTemplate[];
}

export default function CreateCompetition({
    statuses,
    sportTypes,
    culturalTypes,
    competitionKinds,
    competitionKindLabels,
    bracketFormats,
    bracketFormatLabels,
    departments,
    venues,
    organizations,
    officialSportsTemplates = [],
    officialCulturalTemplates = [],
}: CreateCompetitionProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Sports and Cultural', href: sportsIndex.url() },
        { title: 'Create Competition', href: create.url() },
    ];

    const [showConfirmModal, setShowConfirmModal] = useState(false);

    // Declared teams start blank by default until preset is loaded or custom teams added
    const [declaredTeams, setDeclaredTeams] = useState<DeclaredTeamInput[]>([]);
    const [editingTeamIndex, setEditingTeamIndex] = useState<number | null>(null);

    const [newTeamName, setNewTeamName] = useState('');
    const [newTeamCode, setNewTeamCode] = useState('');
    const [newTeamColor, setNewTeamColor] = useState('#3b82f6');
    const [newTeamDepartment, setNewTeamDepartment] = useState('');

    const [templateTab, setTemplateTab] = useState<'all' | 'sports' | 'cultural'>('all');
    const [templateSearch, setTemplateSearch] = useState('');
    const [rulesetSelection, setRulesetSelection] = useState<
        'siklab' | 'custom' | null
    >(null);

    const handleStartEdit = (index: number) => {
        const team = declaredTeams[index];
        if (!team) return;
        setEditingTeamIndex(index);
        setNewTeamName(team.name);
        setNewTeamCode(team.code ?? '');
        setNewTeamColor(team.color ?? '#3b82f6');
        setNewTeamDepartment(team.department ?? '');
    };

    const handleCancelEdit = () => {
        setEditingTeamIndex(null);
        setNewTeamName('');
        setNewTeamCode('');
        setNewTeamColor('#3b82f6');
        setNewTeamDepartment('');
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
                          department: newTeamDepartment.trim().toUpperCase() || undefined,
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
                department: newTeamDepartment.trim().toUpperCase() || undefined,
            },
        ]);
        setNewTeamName('');
        setNewTeamCode('');
        setNewTeamDepartment('');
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
            banner_image: null,
            declared_teams: [],
        });

    const setDataMany = (patch: Partial<EventFormData>) => {
        Object.entries(patch).forEach(([key, value]) => {
            setData(
                key as keyof EventFormData,
                value as EventFormData[keyof EventFormData],
            );
        });
    };

    transform((formData) => {
        const stripped = stripInactiveFormFields(formData);
        const includesSportsMode =
            formData.competition_kind === 'sports' ||
            formData.competition_kind === 'sports_and_cultural';
        const includesCulturalMode =
            formData.competition_kind === 'cultural' ||
            formData.competition_kind === 'sports_and_cultural';
        const isSiklabRuleset =
            formData.competition_ruleset === 'cspc_intramurals_2025';

        return {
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
                formData.competition_kind === 'custom'
                    ? []
                    : declaredTeams.map((t) => ({
                          name: t.name,
                          code: t.code || null,
                          color: t.color || '#3b82f6',
                          department: t.department || null,
                      })),
            sports: [],
            culturals:
                formData.competition_kind === 'custom'
                    ? stripped.culturals
                    : [],
        };
    });

    const selectedSports = data.selected_sports ?? [];
    const selectedCulturals = data.selected_culturals ?? [];

    const toggleSportTemplate = (sportType: string) => {
        const exists = selectedSports.includes(sportType);
        setData(
            'selected_sports',
            exists
                ? selectedSports.filter((item) => item !== sportType)
                : [...selectedSports, sportType],
        );
    };

    const toggleCulturalTemplate = (culturalType: string) => {
        const exists = selectedCulturals.includes(culturalType);
        setData(
            'selected_culturals',
            exists
                ? selectedCulturals.filter((item) => item !== culturalType)
                : [...selectedCulturals, culturalType],
        );
    };

    const selectAllSports = () => {
        setData(
            'selected_sports',
            officialSportsTemplates.map((t) => t.sport_type),
        );
    };

    const clearAllSports = () => {
        setData('selected_sports', []);
    };

    const selectAllCulturals = () => {
        setData(
            'selected_culturals',
            officialCulturalTemplates.map((t) => t.cultural_type),
        );
    };

    const clearAllCulturals = () => {
        setData('selected_culturals', []);
    };

    const selectAllActiveTemplates = () => {
        setDataMany({
            ...(isSports
                ? {
                      selected_sports: officialSportsTemplates.map(
                          (t) => t.sport_type,
                      ),
                  }
                : {}),
            ...(isCultural
                ? {
                      selected_culturals: officialCulturalTemplates.map(
                          (t) => t.cultural_type,
                      ),
                  }
                : {}),
        });
    };

    const clearAllActiveTemplates = () => {
        setDataMany({
            ...(isSports ? { selected_sports: [] } : {}),
            ...(isCultural ? { selected_culturals: [] } : {}),
        });
    };

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setShowConfirmModal(true);
    };

    const handleConfirmedSubmit = () => {
        post(store.url(), {
            forceFormData: true,
            onError: () => setShowConfirmModal(false),
        });
    };

    const isSports =
        data.competition_kind === 'sports' ||
        data.competition_kind === 'sports_and_cultural';
    const isCultural =
        data.competition_kind === 'cultural' ||
        data.competition_kind === 'sports_and_cultural';

    const filteredSportsTemplates = officialSportsTemplates.filter((t) => {
        if (!templateSearch.trim()) return true;
        const q = templateSearch.toLowerCase().trim();
        return (
            t.sport_type.toLowerCase().includes(q) ||
            t.format.toLowerCase().includes(q) ||
            (t.bracket_format && t.bracket_format.toLowerCase().includes(q))
        );
    });

    const filteredCulturalTemplates = officialCulturalTemplates.filter((t) => {
        if (!templateSearch.trim()) return true;
        const q = templateSearch.toLowerCase().trim();
        return (
            t.cultural_type.toLowerCase().includes(q) ||
            (t.category && t.category.toLowerCase().includes(q))
        );
    });

    const visibleSportsTemplates =
        isSports && (templateTab === 'all' || templateTab === 'sports')
            ? filteredSportsTemplates
            : [];
    const visibleCulturalTemplates =
        isCultural && (templateTab === 'all' || templateTab === 'cultural')
            ? filteredCulturalTemplates
            : [];

    const totalAvailableTemplates =
        (isSports ? officialSportsTemplates.length : 0) +
        (isCultural ? officialCulturalTemplates.length : 0);
    const totalVisibleTemplates =
        visibleSportsTemplates.length + visibleCulturalTemplates.length;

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
                            Template-based setup with declared teams & official
                            CSPC Intramurals rules.
                        </p>
                    </div>
                </div>

                <form onSubmit={handleFormSubmit} className="space-y-8">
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
                                <CardTitle>Choose Competition Type</CardTitle>
                            </div>
                            <CardDescription>
                                Predefined event templates and official CSPC
                                Intramurals guidelines will be automatically
                                attached.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-3 sm:grid-cols-2">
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
                                        SIKLAB 2025 Official Rules
                                    </span>
                                    <span className="mt-1 block text-xs text-muted-foreground">
                                        Provisions the approved sports, cultural
                                        events, rosters, formats, and scoring
                                        rules.
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setRulesetSelection('custom');
                                        setData('competition_ruleset', '');
                                    }}
                                    className={`cursor-pointer rounded-xl border-2 p-4 text-left transition-colors ${
                                        rulesetSelection === 'custom'
                                            ? 'border-primary bg-primary/10'
                                            : 'border-border/70 hover:bg-muted/30'
                                    }`}
                                >
                                    <span className="block font-semibold">
                                        Custom Competition
                                    </span>
                                    <span className="mt-1 block text-xs text-muted-foreground">
                                        Keeps formats and scoring configurable
                                        without applying SIKLAB-specific
                                        restrictions.
                                    </span>
                                </button>
                            </div>
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setData('competition_kind', 'sports');
                                        setTemplateTab('all');
                                    }}
                                    className={`relative flex cursor-pointer flex-col rounded-xl border-2 p-4 text-left transition-all ${
                                        data.competition_kind === 'sports'
                                            ? 'border-primary bg-primary/10 shadow-sm'
                                            : 'border-border/70 hover:border-border hover:bg-muted/30'
                                    }`}
                                >
                                    <div className="mb-2 flex items-center justify-between">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                                            <Trophy className="h-5 w-5" />
                                        </div>
                                        {data.competition_kind === 'sports' && (
                                            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                                            </div>
                                        )}
                                    </div>
                                    <span className="font-semibold text-foreground">
                                        Sports Only
                                    </span>
                                    <span className="mt-1 text-xs text-muted-foreground">
                                        Includes all official sports templates (Basketball, Volleyball, Sepak Takraw, Chess, etc.)
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setData('competition_kind', 'cultural');
                                        setTemplateTab('all');
                                    }}
                                    className={`relative flex cursor-pointer flex-col rounded-xl border-2 p-4 text-left transition-all ${
                                        data.competition_kind === 'cultural'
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
                                        Includes all official cultural & special events templates (Vocal Solo, Hip Hop, Mr. & Ms. CSPC, etc.)
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setData(
                                            'competition_kind',
                                            'sports_and_cultural',
                                        );
                                        setTemplateTab('all');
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
                                        Full Intramurals package with both sports and cultural competition suites.
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setRulesetSelection('custom');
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
                                        setTemplateTab('all');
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
                                        {data.competition_kind === 'custom' && (
                                            <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                                            </div>
                                        )}
                                    </div>
                                    <span className="font-semibold text-foreground">
                                        Custom Categories
                                    </span>
                                    <span className="mt-1 text-xs text-muted-foreground">
                                        Free-form categories (e.g., Programming, CTF, AI) with allotted slots, rules &amp; rubrics.
                                    </span>
                                </button>
                            </div>

                            {/* Overall Competition Scoring System (for Sports / Cultural modes) */}
                            {data.competition_kind !== '' &&
                                data.competition_kind !== 'custom' && (
                                    <div className="space-y-3 rounded-xl border border-border/80 bg-background/50 p-4 md:p-5 shadow-sm">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                                    <Scale className="h-4 w-4" />
                                                </span>
                                                <h4 className="text-sm font-semibold text-foreground">
                                                    Overall Competition Scoring System
                                                </h4>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                Choose how overall department or team standings are ranked across all categories in this competition.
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
                                                            Placement-Based (Points)
                                                        </span>
                                                        {data.overall_scoring_mode ===
                                                            'placement' && (
                                                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="mt-1 text-xs text-muted-foreground">
                                                        Ranks overall teams by accumulated placement points (Champion, 1st/2nd Runner-Up, Participation), with medals as tie-breaker.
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
                                                            By Medals (Gold / Silver / Bronze)
                                                        </span>
                                                        {data.overall_scoring_mode ===
                                                            'medals' && (
                                                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="mt-1 text-xs text-muted-foreground">
                                                        Ranks overall teams Olympic-style by Gold medals won first, followed by Silver medals, Bronze medals, and points as tie-breaker.
                                                    </p>
                                                </div>
                                            </button>
                                        </div>
                                    </div>
                                )}

                            {/* Templates Selection / Custom Categories Summary (shown once a competition mode is selected) */}
                            {data.competition_kind !== '' && (
                            <div className="space-y-4 rounded-xl border border-border/80 bg-background/50 p-4 md:p-5 shadow-sm">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                                <CheckCircle2 className="h-4 w-4" />
                                            </span>
                                            <h4 className="text-sm font-semibold text-foreground">
                                                {data.competition_ruleset === ''
                                                    ? 'Competition Setup'
                                                    : 'Select SIKLAB Event Categories'}
                                            </h4>
                                            <Badge
                                                variant="outline"
                                                className="text-xs"
                                            >
                                                {data.competition_ruleset === ''
                                                    ? 'Custom setup'
                                                    : isSports && isCultural
                                                      ? `${selectedSports.length}/${officialSportsTemplates.length} Sports + ${selectedCulturals.length}/${officialCulturalTemplates.length} Cultural Selected`
                                                      : isSports
                                                        ? `${selectedSports.length} of ${officialSportsTemplates.length} Sports Selected`
                                                        : `${selectedCulturals.length} of ${officialCulturalTemplates.length} Cultural Selected`}
                                            </Badge>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {data.competition_ruleset === ''
                                                ? 'No SIKLAB templates will be injected. You can configure individual sports or cultural events freely.'
                                                : 'Choose only the official SIKLAB sports and/or cultural categories you want to include in this competition.'}
                                        </p>
                                    </div>

                                    {data.competition_ruleset !== '' && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/20 p-1 text-xs">
                                                <button
                                                    type="button"
                                                    onClick={selectAllActiveTemplates}
                                                    className="cursor-pointer rounded-md px-2.5 py-1 font-medium text-primary transition-colors hover:bg-primary/10"
                                                >
                                                    Select All
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={clearAllActiveTemplates}
                                                    className="cursor-pointer rounded-md px-2.5 py-1 font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                                >
                                                    Clear
                                                </button>
                                            </div>

                                            {/* Tabs Filter (if both sports & cultural active and ruleset selected) */}
                                            {isSports && isCultural && (
                                                <div className="inline-flex rounded-lg border border-border bg-muted/30 p-1 text-xs">
                                                    <button
                                                        type="button"
                                                        onClick={() => setTemplateTab('all')}
                                                        className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                                                            templateTab === 'all'
                                                                ? 'bg-background text-foreground shadow-xs'
                                                                : 'text-muted-foreground hover:text-foreground'
                                                        }`}
                                                    >
                                                        All ({totalAvailableTemplates})
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setTemplateTab('sports')}
                                                        className={`inline-flex items-center gap-1.5 cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                                                            templateTab === 'sports'
                                                                ? 'bg-background text-foreground shadow-xs'
                                                                : 'text-muted-foreground hover:text-foreground'
                                                        }`}
                                                    >
                                                        <Trophy className="h-3.5 w-3.5 text-blue-500" />
                                                        Sports ({selectedSports.length}/{officialSportsTemplates.length})
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setTemplateTab('cultural')}
                                                        className={`inline-flex items-center gap-1.5 cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                                                            templateTab === 'cultural'
                                                                ? 'bg-background text-foreground shadow-xs'
                                                                : 'text-muted-foreground hover:text-foreground'
                                                        }`}
                                                    >
                                                        <Sparkles className="h-3.5 w-3.5 text-purple-500" />
                                                        Cultural ({selectedCulturals.length}/{officialCulturalTemplates.length})
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {data.competition_ruleset !== '' ? (
                                    <>
                                        {(errors.selected_sports ||
                                            errors.selected_culturals) && (
                                            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                                                {errors.selected_sports ||
                                                    errors.selected_culturals}
                                            </div>
                                        )}

                                        {/* Search Bar */}
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                                            <Input
                                                type="text"
                                                value={templateSearch}
                                                onChange={(e) => setTemplateSearch(e.target.value)}
                                                placeholder="Search SIKLAB categories to add (e.g. Basketball, Vocal Solo, Badminton, Chess)..."
                                                className="h-9 pl-9 pr-8 text-xs bg-background/80"
                                            />
                                            {templateSearch && (
                                                <button
                                                    type="button"
                                                    onClick={() => setTemplateSearch('')}
                                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                                    title="Clear search"
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>

                                        {/* Templates Display Cards */}
                                        {totalVisibleTemplates === 0 ? (
                                            <div className="rounded-xl border border-dashed border-border/80 p-6 text-center text-xs text-muted-foreground">
                                                No event templates found matching &ldquo;<span className="font-semibold text-foreground">{templateSearch}</span>&rdquo;.
                                                <button
                                                    type="button"
                                                    onClick={() => setTemplateSearch('')}
                                                    className="ml-2 text-primary underline cursor-pointer"
                                                >
                                                    Clear search filter
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="max-h-80 overflow-y-auto pr-1 space-y-4">
                                                {/* Sports Group */}
                                                {visibleSportsTemplates.length > 0 && (
                                                    <div>
                                                        <div className="mb-2 flex items-center justify-between gap-2">
                                                            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                                                                <Trophy className="h-3.5 w-3.5" />
                                                                <span>
                                                                    Sports Events ({selectedSports.length} of {officialSportsTemplates.length} selected)
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-2 text-[11px]">
                                                                <button
                                                                    type="button"
                                                                    onClick={selectAllSports}
                                                                    className="cursor-pointer font-medium text-blue-600 hover:underline dark:text-blue-400"
                                                                >
                                                                    Select all sports
                                                                </button>
                                                                <span className="text-muted-foreground">·</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={clearAllSports}
                                                                    className="cursor-pointer text-muted-foreground hover:text-foreground hover:underline"
                                                                >
                                                                    Clear
                                                                </button>
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                                                            {visibleSportsTemplates.map((template) => {
                                                                const isSelected = selectedSports.includes(template.sport_type);
                                                                return (
                                                                    <button
                                                                        key={template.sport_type}
                                                                        type="button"
                                                                        onClick={() => toggleSportTemplate(template.sport_type)}
                                                                        className={`group relative flex cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-left transition-all ${
                                                                            isSelected
                                                                                ? 'border-blue-500 bg-blue-500/10 ring-1 ring-blue-500/30 shadow-xs'
                                                                                : 'border-border/70 bg-background/60 opacity-80 hover:opacity-100 hover:border-blue-500/40 hover:bg-blue-500/5'
                                                                        }`}
                                                                    >
                                                                        <div className="flex items-start gap-2">
                                                                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                                                                <Trophy className="h-3 w-3" />
                                                                            </span>
                                                                            <div className="min-w-0 flex-1">
                                                                                <span
                                                                                    className="block truncate text-xs font-semibold text-foreground"
                                                                                    title={template.sport_type}
                                                                                >
                                                                                    {template.sport_type}
                                                                                </span>
                                                                                <span className="text-[10px] text-muted-foreground capitalize">
                                                                                    {template.format} format
                                                                                </span>
                                                                            </div>
                                                                            <span
                                                                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                                                                    isSelected
                                                                                        ? 'border-blue-600 bg-blue-600 text-white'
                                                                                        : 'border-muted-foreground/40 bg-background'
                                                                                }`}
                                                                            >
                                                                                {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                                                            </span>
                                                                        </div>
                                                                        <div className="mt-2 flex items-center justify-between border-t border-blue-500/10 pt-1.5 text-[10px] text-blue-700 dark:text-blue-300">
                                                                            <span className="flex items-center gap-1">
                                                                                <Users className="h-3 w-3 opacity-70" />
                                                                                {template.min_players === template.max_players
                                                                                    ? `${template.min_players}p`
                                                                                    : `${template.min_players}–${template.max_players}p`}
                                                                            </span>
                                                                            <span className="font-mono text-[9px] uppercase opacity-75">
                                                                                {template.bracket_format.replace('_', ' ')}
                                                                            </span>
                                                                        </div>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Cultural Group */}
                                                {visibleCulturalTemplates.length > 0 && (
                                                    <div>
                                                        <div className="mb-2 mt-2 flex items-center justify-between gap-2">
                                                            <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-600 dark:text-purple-400">
                                                                <Sparkles className="h-3.5 w-3.5" />
                                                                <span>
                                                                    Cultural &amp; Special Events ({selectedCulturals.length} of {officialCulturalTemplates.length} selected)
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-2 text-[11px]">
                                                                <button
                                                                    type="button"
                                                                    onClick={selectAllCulturals}
                                                                    className="cursor-pointer font-medium text-purple-600 hover:underline dark:text-purple-400"
                                                                >
                                                                    Select all cultural
                                                                </button>
                                                                <span className="text-muted-foreground">·</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={clearAllCulturals}
                                                                    className="cursor-pointer text-muted-foreground hover:text-foreground hover:underline"
                                                                >
                                                                    Clear
                                                                </button>
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                                                            {visibleCulturalTemplates.map((template) => {
                                                                const isSelected = selectedCulturals.includes(template.cultural_type);
                                                                return (
                                                                    <button
                                                                        key={template.cultural_type}
                                                                        type="button"
                                                                        onClick={() => toggleCulturalTemplate(template.cultural_type)}
                                                                        className={`group relative flex cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-left transition-all ${
                                                                            isSelected
                                                                                ? 'border-purple-500 bg-purple-500/10 ring-1 ring-purple-500/30 shadow-xs'
                                                                                : 'border-border/70 bg-background/60 opacity-80 hover:opacity-100 hover:border-purple-500/40 hover:bg-purple-500/5'
                                                                        }`}
                                                                    >
                                                                        <div className="flex items-start gap-2">
                                                                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400">
                                                                                <Sparkles className="h-3.5 w-3.5" />
                                                                            </span>
                                                                            <div className="min-w-0 flex-1">
                                                                                <span
                                                                                    className="block truncate text-xs font-semibold text-foreground"
                                                                                    title={template.cultural_type}
                                                                                >
                                                                                    {template.cultural_type}
                                                                                </span>
                                                                                <span className="text-[10px] text-muted-foreground">
                                                                                    {template.category || 'Cultural Event'}
                                                                                </span>
                                                                            </div>
                                                                            <span
                                                                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                                                                    isSelected
                                                                                        ? 'border-purple-600 bg-purple-600 text-white'
                                                                                        : 'border-muted-foreground/40 bg-background'
                                                                                }`}
                                                                            >
                                                                                {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                                                            </span>
                                                                        </div>
                                                                        <div className="mt-2 flex items-center justify-between border-t border-purple-500/10 pt-1.5 text-[10px] text-purple-700 dark:text-purple-300">
                                                                            <span>{template.criteria_count} criteria</span>
                                                                            <span className="rounded bg-purple-500/10 px-1 py-0.5 text-[9px] uppercase">
                                                                                {template.scoring_scale}
                                                                            </span>
                                                                        </div>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                                            <span>
                                                Selected {(isSports ? selectedSports.length : 0) + (isCultural ? selectedCulturals.length : 0)} of {totalAvailableTemplates} available SIKLAB categories
                                            </span>
                                            <span className="font-medium text-primary">
                                                SIKLAB 2025 Official Rules
                                            </span>
                                        </div>
                                    </>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="flex items-start gap-3 rounded-xl border border-dashed border-border/80 bg-muted/20 p-4 text-xs text-muted-foreground">
                                            <Compass className="h-5 w-5 shrink-0 text-muted-foreground mt-0.5" />
                                            <div>
                                                <span className="font-semibold text-foreground block">
                                                    Custom Competition Mode
                                                </span>
                                                <span>
                                                    {data.competition_kind ===
                                                    'custom'
                                                        ? 'Define your free-form competition categories, allotted participant slots, rules & guidelines, and judging rubrics below.'
                                                        : 'No SIKLAB templates will be auto-generated. You will have full flexibility to define and organize individual events, schedules, and custom scoring brackets after creating this competition.'}
                                                </span>
                                            </div>
                                        </div>

                                        {data.competition_kind === 'custom' && (
                                            <EventFormCustomCategoriesSection
                                                data={data}
                                                setData={setData}
                                                errors={errors}
                                                venues={venues}
                                            />
                                        )}
                                    </div>
                                )}
                            </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* STEP 2: Declare Teams First (hidden for Custom Categories mode) */}
                    {data.competition_kind !== 'custom' && (
                        <Card className="border-amber-500/20 bg-gradient-to-b from-amber-500/5 via-background to-background">
                        <CardHeader>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
                                        2
                                    </span>
                                    <CardTitle>
                                        Declare Official Teams First
                                    </CardTitle>
                                    {declaredTeams.length > 0 && (
                                        <Badge variant="outline" className="text-xs border-amber-500/30 text-amber-600 dark:text-amber-400">
                                            {declaredTeams.length} {declaredTeams.length === 1 ? 'Team' : 'Teams'}
                                        </Badge>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={applyCollegePreset}
                                        className="h-8 gap-1.5 rounded-lg text-xs font-medium border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer"
                                    >
                                        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                                        Preset: CSPC Colleges
                                    </Button>
                                    {declaredTeams.length > 0 && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={handleClearTeams}
                                            className="h-8 gap-1 rounded-lg text-xs text-muted-foreground hover:text-destructive cursor-pointer"
                                            title="Clear all declared teams"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                            Clear All
                                        </Button>
                                    )}
                                </div>
                            </div>
                            <CardDescription>
                                Declare the participating teams for this competition (e.g. College of Computer Studies, CEA, etc.).
                                Tournament brackets and team standings will only use these declared teams.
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
                                        No Official Teams Declared Yet
                                    </h4>
                                    <p className="mt-1 max-w-md text-xs text-muted-foreground">
                                        Tournament brackets and event rosters can only use declared teams.
                                        You can load the official CSPC Colleges preset, or add custom teams below.
                                    </p>
                                    <Button
                                        type="button"
                                        onClick={applyCollegePreset}
                                        className="mt-4 gap-2 bg-amber-600 font-medium text-white shadow-sm hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600 cursor-pointer"
                                    >
                                        <Sparkles className="h-4 w-4" />
                                        Load CSPC Colleges Preset (7 Teams)
                                    </Button>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                                        <span>
                                            Declared Teams ({declaredTeams.length}): Click <Pencil className="inline h-3 w-3 mx-0.5 text-amber-600 dark:text-amber-400" /> to edit name, code, or color.
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                        {declaredTeams.map((team, index) => {
                                            const isEditingThis = editingTeamIndex === index;
                                            return (
                                                <div
                                                    key={`${team.name}-${index}`}
                                                    className={`group relative flex items-center justify-between gap-3 rounded-xl border p-3 transition-all ${
                                                        isEditingThis
                                                            ? 'border-amber-500 bg-amber-500/10 shadow-sm ring-2 ring-amber-500/40'
                                                            : 'border-border/80 bg-background/80 hover:border-border hover:bg-muted/20'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                        <span
                                                            className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-background shadow-xs"
                                                            style={{
                                                                backgroundColor: team.color || '#3b82f6',
                                                            }}
                                                        />
                                                        <div className="min-w-0 flex-1">
                                                            <span
                                                                className="block truncate text-xs font-semibold text-foreground"
                                                                title={team.name}
                                                            >
                                                                {team.name}
                                                            </span>
                                                            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                                                                {team.code && (
                                                                    <span className="font-mono font-medium text-foreground/80">
                                                                        {team.code}
                                                                    </span>
                                                                )}
                                                                {team.department && team.department !== team.code && (
                                                                    <span>• {team.department}</span>
                                                                )}
                                                                {isEditingThis && (
                                                                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                                                                        • Editing...
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-1 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleStartEdit(index)}
                                                            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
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
                                                            onClick={() => handleRemoveTeam(index)}
                                                            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                                                            title="Remove team"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Add / Edit team inputs */}
                            <div className="rounded-xl border border-border/80 bg-background/50 p-4 space-y-3">
                                {editingTeamIndex !== null && (
                                    <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-100">
                                        <div className="flex items-center gap-2">
                                            <Pencil className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                                            <span>
                                                Editing team #{editingTeamIndex + 1}: <strong className="font-semibold">{declaredTeams[editingTeamIndex]?.name}</strong>
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleCancelEdit}
                                            className="text-xs text-amber-700 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-100 underline cursor-pointer"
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
                                                setNewTeamName(e.target.value)
                                            }
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    if (editingTeamIndex !== null) {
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
                                                setNewTeamCode(e.target.value)
                                            }
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    if (editingTeamIndex !== null) {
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
                                            value={newTeamDepartment}
                                            onChange={(e) =>
                                                setNewTeamDepartment(e.target.value)
                                            }
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    if (editingTeamIndex !== null) {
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
                                                    setNewTeamColor(e.target.value)
                                                }
                                                className="h-9 w-9 cursor-pointer rounded-md border border-input bg-background p-0.5 shrink-0"
                                            />
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {PRESET_COLORS.map((c) => (
                                                    <button
                                                        key={c.hex}
                                                        type="button"
                                                        onClick={() => setNewTeamColor(c.hex)}
                                                        className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                                                            newTeamColor.toLowerCase() === c.hex.toLowerCase()
                                                                ? 'scale-110 ring-2 ring-primary ring-offset-1 border-white'
                                                                : 'hover:scale-105 border-border/60'
                                                        }`}
                                                        style={{ backgroundColor: c.hex }}
                                                        title={c.label}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
                                    {editingTeamIndex !== null ? (
                                        <>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={handleCancelEdit}
                                                className="gap-1.5 rounded-lg text-xs cursor-pointer"
                                            >
                                                <X className="h-3.5 w-3.5" /> Cancel
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={handleSaveEdit}
                                                disabled={!newTeamName.trim()}
                                                className="gap-1.5 rounded-lg text-xs bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:hover:bg-amber-600 cursor-pointer"
                                            >
                                                <Check className="h-3.5 w-3.5" /> Save Changes
                                            </Button>
                                        </>
                                    ) : (
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={handleAddTeam}
                                            disabled={!newTeamName.trim()}
                                            className="gap-1.5 rounded-lg text-xs cursor-pointer"
                                        >
                                            <Plus className="h-3.5 w-3.5" /> Add Team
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
                                    {data.competition_kind === 'custom' ? 2 : 3}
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
                                competitionKindLabels={competitionKindLabels}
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
                                    ? 'On submit, CSPC EventHub will create your custom competition categories with their allotted slots, rules, and judging rubrics.'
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
                    officialSportsTemplatesCount={selectedSports.length}
                    officialCulturalTemplatesCount={selectedCulturals.length}
                />
            </div>
        </AppLayout>
    );
}
