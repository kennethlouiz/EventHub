import { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    CheckCircle2,
    Compass,
    Info,
    Layers,
    Plus,
    Sparkles,
    Trash2,
    Trophy,
    Users,
} from 'lucide-react';

import {
    create,
    index as sportsIndex,
    store,
} from '@/actions/App/Http/Controllers/Organization/SportController';
import AlertError from '@/components/alert-error';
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
import AppLayout from '@/layouts/app-layout';
import { stripInactiveFormFields } from '@/lib/event-form-sections';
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

    const [declaredTeams, setDeclaredTeams] = useState<DeclaredTeamInput[]>([
        {
            name: 'College of Engineering and Architecture (CEA)',
            code: 'CEA',
            color: '#d97706',
            department: 'CEA',
        },
        {
            name: 'College of Computer Studies (CCS)',
            code: 'CCS',
            color: '#0284c7',
            department: 'CCS',
        },
        {
            name: 'College of Health Sciences (CHS)',
            code: 'CHS',
            color: '#dc2626',
            department: 'CHS',
        },
        {
            name: 'College of Tourism, Hospitality and Business Managament (CTHBM)',
            code: 'CTHBM',
            color: '#059669',
            department: 'CTHBM',
        },
        {
            name: 'College of Technological and Developmental Education (CTDE)',
            code: 'CTDE',
            color: '#2563eb',
            department: 'CTDE',
        },
        {
            name: 'College of Arts and Sciences (CAS)',
            code: 'CAS',
            color: '#7c3aed',
            department: 'CAS',
        },
        {
            name: 'Buhi Campus',
            code: 'BUHI',
            color: '#db2777',
            department: 'BUHI',
        },
    ]);

    const [newTeamName, setNewTeamName] = useState('');
    const [newTeamCode, setNewTeamCode] = useState('');
    const [newTeamColor, setNewTeamColor] = useState('#3b82f6');

    const handleAddTeam = () => {
        const trimmed = newTeamName.trim();
        if (!trimmed) return;
        if (
            declaredTeams.some(
                (t) => t.name.toLowerCase() === trimmed.toLowerCase(),
            )
        )
            return;

        setDeclaredTeams((prev) => [
            ...prev,
            {
                name: trimmed,
                code: newTeamCode.trim().toUpperCase() || undefined,
                color: newTeamColor,
            },
        ]);
        setNewTeamName('');
        setNewTeamCode('');
    };

    const handleRemoveTeam = (index: number) => {
        setDeclaredTeams((prev) => prev.filter((_, i) => i !== index));
    };

    const applyCollegePreset = () => {
        setDeclaredTeams([
            {
                name: 'College of Engineering and Architecture (CEA)',
                code: 'CEA',
                color: '#d97706',
                department: 'CEA',
            },
            {
                name: 'College of Computer Studies (CCS)',
                code: 'CCS',
                color: '#0284c7',
                department: 'CCS',
            },
            {
                name: 'College of Health Sciences (CHS)',
                code: 'CHS',
                color: '#dc2626',
                department: 'CHS',
            },
            {
                name: 'College of Tourism, Hospitality and Business Managament (CTHBM)',
                code: 'CTHBM',
                color: '#059669',
                department: 'CTHBM',
            },
            {
                name: 'College of Technological and Developmental Education (CTDE)',
                code: 'CTDE',
                color: '#2563eb',
                department: 'CTDE',
            },
            {
                name: 'College of Arts and Sciences (CAS)',
                code: 'CAS',
                color: '#7c3aed',
                department: 'CAS',
            },
            {
                name: 'Buhi Campus',
                code: 'BUHI',
                color: '#db2777',
                department: 'BUHI',
            },
        ]);
    };

    const applyHousePreset = () => {
        setDeclaredTeams([
            { name: 'Zephyr', code: 'ZPH', color: '#0284c7' },
            { name: 'Wind', code: 'WND', color: '#10b981' },
            { name: 'Fire', code: 'FIR', color: '#ef4444' },
            { name: 'Water', code: 'WTR', color: '#3b82f6' },
        ]);
    };

    const { data, setData, post, processing, errors, transform } =
        useForm<EventFormData>({
            title: '',
            description: '',
            category: 'competition',
            competition_kind: 'sports_and_cultural',
            competition_ruleset: 'cspc_intramurals_2025',
            is_published: false,
            venue: '',
            location_url: '',
            start_datetime: '',
            end_datetime: '',
            registration_deadline: '',
            max_participants: '',
            is_featured: false,
            attendance_required: true,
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

        return {
            ...stripped,
            category: 'competition',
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
            declared_teams: declaredTeams.map((t) => ({
                name: t.name,
                code: t.code || null,
                color: t.color || '#3b82f6',
                department: t.department || null,
            })),
            sports: [],
            culturals: [],
        };
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(store.url(), { forceFormData: true });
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
                            Template-based setup with declared teams & official
                            CSPC Intramurals rules.
                        </p>
                    </div>
                </div>

                <form onSubmit={submit} className="space-y-8">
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
                                        setData(
                                            'competition_ruleset',
                                            'cspc_intramurals_2025',
                                        );
                                        setData(
                                            'competition_kind',
                                            'sports_and_cultural',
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
                                    onClick={() =>
                                        setData('competition_ruleset', '')
                                    }
                                    className={`rounded-xl border-2 p-4 text-left transition-colors ${
                                        data.competition_ruleset === ''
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
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setData('competition_kind', 'sports');
                                        setData('competition_ruleset', '');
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
                                        Includes all 10 official sports
                                        templates (Basketball, Volleyball, Sepak
                                        Takraw, Chess, etc.)
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setData('competition_kind', 'cultural');
                                        setData('competition_ruleset', '');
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
                                        Includes all 18 official cultural &
                                        special events templates (Vocal Solo,
                                        Hip Hop, Mr. & Ms. CSPC, etc.)
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setData(
                                            'competition_kind',
                                            'sports_and_cultural',
                                        )
                                    }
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
                                        Full Intramurals package with both
                                        sports and cultural competition suites.
                                    </span>
                                </button>
                            </div>

                            {/* Templates Included Live Summary */}
                            <div className="space-y-3 rounded-xl border border-border/80 bg-background/50 p-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 text-sm font-medium">
                                        <CheckCircle2 className="h-4 w-4 text-primary" />
                                        <span>
                                            Automatically Included Templates
                                        </span>
                                    </div>
                                    <Badge
                                        variant="outline"
                                        className="text-xs"
                                    >
                                        {data.competition_ruleset === ''
                                            ? 'Custom setup'
                                            : isSports && isCultural
                                              ? `${officialSportsTemplates.length} Sports + ${officialCulturalTemplates.length} Cultural`
                                              : isSports
                                                ? `${officialSportsTemplates.length} Sports`
                                                : `${officialCulturalTemplates.length} Cultural`}
                                    </Badge>
                                </div>
                                <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1">
                                    {data.competition_ruleset !== '' &&
                                        isSports &&
                                        officialSportsTemplates.map(
                                            (template) => (
                                                <span
                                                    key={template.sport_type}
                                                    className="inline-flex items-center gap-1 rounded-md border border-blue-500/20 bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-700 capitalize dark:text-blue-300"
                                                >
                                                    {template.sport_type}
                                                    <span className="font-mono text-[10px] opacity-75">
                                                        ({template.min_players}-
                                                        {template.max_players}p)
                                                    </span>
                                                </span>
                                            ),
                                        )}
                                    {data.competition_ruleset !== '' &&
                                        isCultural &&
                                        officialCulturalTemplates.map(
                                            (template) => (
                                                <span
                                                    key={template.cultural_type}
                                                    className="inline-flex items-center rounded-md border border-purple-500/20 bg-purple-500/10 px-2.5 py-1 text-xs font-medium text-purple-700 capitalize dark:text-purple-300"
                                                >
                                                    {template.cultural_type}
                                                </span>
                                            ),
                                        )}
                                    {data.competition_ruleset === '' && (
                                        <span className="text-xs text-muted-foreground">
                                            No SIKLAB templates will be
                                            provisioned. Add only the events
                                            needed for this custom competition.
                                        </span>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* STEP 2: Declare Teams First */}
                    <Card className="border-amber-500/20 bg-gradient-to-b from-amber-500/5 via-background to-background">
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
                                        2
                                    </span>
                                    <CardTitle>
                                        Declare Official Teams First
                                    </CardTitle>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={applyHousePreset}
                                        className="h-7 rounded-lg text-xs"
                                    >
                                        Preset: Houses (Zephyr, Wind...)
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={applyCollegePreset}
                                        className="h-7 rounded-lg text-xs"
                                    >
                                        Preset: CSPC Colleges
                                    </Button>
                                </div>
                            </div>
                            <CardDescription>
                                Declare the participating teams for this
                                competition (e.g. Zephyr, Wind, Fire, Water).
                                Later, each sport can only pick from these
                                declared teams.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {/* Current declared teams chips */}
                            <div className="flex min-h-[44px] flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-3">
                                {declaredTeams.length === 0 ? (
                                    <span className="text-xs text-muted-foreground italic">
                                        No teams declared yet. Type a team name
                                        below and press Add.
                                    </span>
                                ) : (
                                    declaredTeams.map((team, index) => (
                                        <div
                                            key={`${team.name}-${index}`}
                                            className="inline-flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-sm font-medium"
                                            style={{
                                                borderColor: team.color
                                                    ? `${team.color}50`
                                                    : undefined,
                                            }}
                                        >
                                            <span
                                                className="h-2.5 w-2.5 rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        team.color || '#3b82f6',
                                                }}
                                            />
                                            <span>{team.name}</span>
                                            {team.code && (
                                                <span className="font-mono text-xs text-muted-foreground">
                                                    ({team.code})
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleRemoveTeam(index)
                                                }
                                                className="cursor-pointer text-muted-foreground hover:text-destructive"
                                                title="Remove team"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>

                            {/* Add team inputs */}
                            <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-12">
                                <div className="grid gap-1.5 sm:col-span-6">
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
                                                handleAddTeam();
                                            }
                                        }}
                                        placeholder="e.g. Zephyr, CCS, Wind..."
                                    />
                                </div>
                                <div className="grid gap-1.5 sm:col-span-3">
                                    <Label
                                        htmlFor="new-team-code"
                                        className="text-xs"
                                    >
                                        Code / Tag (optional)
                                    </Label>
                                    <Input
                                        id="new-team-code"
                                        value={newTeamCode}
                                        onChange={(e) =>
                                            setNewTeamCode(e.target.value)
                                        }
                                        placeholder="e.g. ZPH, WND"
                                        maxLength={10}
                                    />
                                </div>
                                <div className="grid gap-1.5 sm:col-span-1">
                                    <Label
                                        htmlFor="new-team-color"
                                        className="text-xs"
                                    >
                                        Color
                                    </Label>
                                    <input
                                        id="new-team-color"
                                        type="color"
                                        value={newTeamColor}
                                        onChange={(e) =>
                                            setNewTeamColor(e.target.value)
                                        }
                                        className="h-9 w-full cursor-pointer rounded-md border border-input bg-background p-0.5"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={handleAddTeam}
                                        disabled={!newTeamName.trim()}
                                        className="w-full cursor-pointer gap-1.5 rounded-xl"
                                    >
                                        <Plus className="h-4 w-4" /> Add Team
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* STEP 3: Basic Event Details */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                                    3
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

                    <div className="flex items-center justify-between border-t border-border pt-6">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Info className="h-4 w-4 text-primary" />
                            <span>
                                On submit, CSPC EventHub will automatically
                                provision official sports/cultural event
                                templates with rules and bracket engines
                                attached.
                            </span>
                        </div>
                        <div className="flex items-center gap-3">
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
            </div>
        </AppLayout>
    );
}
