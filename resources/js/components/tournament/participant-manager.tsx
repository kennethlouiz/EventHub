import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    AtSign,
    ChevronDown,
    ChevronUp,
    Pencil,
    Plus,
    Shield,
    Trash2,
    Upload,
    User,
    UserCheck,
    UserPlus,
    UserRound,
    Users,
    UserX,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import {
    destroy,
    store,
    update,
    withdraw,
} from '@/actions/App/Http/Controllers/Organization/SportTeamController';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { SportEventFormat, SportTeamResource } from '@/types';

export interface RegisteredTournamentStudent {
    id: number;
    name: string;
    student_number: string | null;
    department: string | null;
    is_assigned: boolean;
}

interface DepartmentOption {
    code: string;
    label: string;
}

interface ParticipantManagerProps {
    eventId: number;
    sportEventId: number;
    format: SportEventFormat;
    participants: SportTeamResource[];
    registeredStudents: RegisteredTournamentStudent[];
    departmentOptions: DepartmentOption[];
    showDepartmentField: boolean;
    readOnly?: boolean;
    declaredTeams?: Array<{
        id: number;
        name: string;
        code?: string | null;
        color?: string | null;
        department?: string | null;
    }>;
    templateLimits?: {
        min_players: number;
        max_players: number;
        student_coaches: number;
        faculty_coaches: number;
    };
}

export function ParticipantManager({
    eventId,
    sportEventId,
    format,
    participants,
    registeredStudents,
    departmentOptions,
    showDepartmentField,
    readOnly = false,
    declaredTeams = [],
    templateLimits,
}: ParticipantManagerProps) {
    const isIndividual = format === 'individual';
    const label = isIndividual ? 'Individual' : 'Team';
    const [editingId, setEditingId] = useState<number | null>(null);
    const [entryMode, setEntryMode] = useState<'account' | 'custom'>(
        registeredStudents.length > 0 ? 'account' : 'custom',
    );
    const [studentSearch, setStudentSearch] = useState('');
    const [teamPlayerInput, setTeamPlayerInput] = useState('');
    const [isBrowseAccountsOpen, setIsBrowseAccountsOpen] = useState(false);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [isDeclareTeamModalOpen, setIsDeclareTeamModalOpen] = useState(false);
    const [newTeamName, setNewTeamName] = useState('');
    const [newTeamCode, setNewTeamCode] = useState('');
    const [newTeamColor, setNewTeamColor] = useState('#3b82f6');
    const [newTeamDept, setNewTeamDept] = useState('');
    const [isDeclaringTeam, setIsDeclaringTeam] = useState(false);

    const form = useForm({
        name: '',
        competition_team_id: null as number | null,
        department: '',
        student_id: '',
        student_ids: [] as number[],
        player_names: [] as string[],
        logo: null as File | null,
        remove_logo: false,
        eligibility_verified: false,
        eligibility_verification_notes: '',
    });
    const route = { event: eventId, sportEvent: sportEventId };

    const editingParticipant = participants.find((p) => p.id === editingId);
    const currentTeamLogo = editingParticipant?.logo_url;

    interface RosterPlayer {
        key: string;
        id?: number;
        name: string;
        isAccount: boolean;
        studentNumber?: string | null;
    }

    const rosterPlayers: RosterPlayer[] = useMemo(() => {
        const list: RosterPlayer[] = [];

        form.data.student_ids.forEach((id) => {
            const found = registeredStudents.find((s) => s.id === id);
            const editPlayer = editingParticipant?.players?.find(
                (p) => p.id === id,
            );
            list.push({
                key: `account-${id}`,
                id,
                name: found?.name ?? editPlayer?.name ?? `Student #${id}`,
                isAccount: true,
                studentNumber: found?.student_number,
            });
        });

        form.data.player_names.forEach((name, idx) => {
            list.push({
                key: `custom-${idx}-${name}`,
                name,
                isAccount: false,
            });
        });

        return list;
    }, [
        form.data.student_ids,
        form.data.player_names,
        registeredStudents,
        editingParticipant,
    ]);

    const handleRemovePlayer = (player: RosterPlayer) => {
        if (player.isAccount && player.id !== undefined) {
            form.setData(
                'student_ids',
                form.data.student_ids.filter((id) => id !== player.id),
            );
        } else {
            form.setData(
                'player_names',
                form.data.player_names.filter((n) => n !== player.name),
            );
        }
    };

    const handleAddPlayerByName = (nameToAdd?: string) => {
        const raw = (
            nameToAdd !== undefined ? nameToAdd : teamPlayerInput
        ).trim();
        if (!raw) return;

        if (
            templateLimits &&
            rosterPlayers.length >= templateLimits.max_players
        ) {
            return;
        }

        const alreadyExists = rosterPlayers.some(
            (p) => p.name.toLowerCase() === raw.toLowerCase(),
        );
        if (alreadyExists) {
            setTeamPlayerInput('');
            return;
        }

        form.setData('player_names', [...form.data.player_names, raw]);
        setTeamPlayerInput('');
    };

    const handleToggleAccountStudent = (student: {
        id: number;
        name: string;
    }) => {
        const isSelected = form.data.student_ids.includes(student.id);
        if (isSelected) {
            form.setData(
                'student_ids',
                form.data.student_ids.filter((id) => id !== student.id),
            );
        } else {
            if (
                templateLimits &&
                rosterPlayers.length >= templateLimits.max_players
            ) {
                return;
            }
            form.setData('student_ids', [...form.data.student_ids, student.id]);
            setTeamPlayerInput('');
        }
    };

    const matchingAccountStudents = useMemo(() => {
        const query = teamPlayerInput.trim().toLowerCase();
        if (!query) return [];

        return registeredStudents.filter((student) => {
            return (
                student.name.toLowerCase().includes(query) ||
                student.student_number?.toLowerCase().includes(query) ||
                student.department?.toLowerCase().includes(query)
            );
        });
    }, [teamPlayerInput, registeredStudents]);

    const visibleStudents = registeredStudents.filter((student) => {
        const query = studentSearch.trim().toLowerCase();

        return (
            query === '' ||
            student.name.toLowerCase().includes(query) ||
            student.student_number?.toLowerCase().includes(query) ||
            student.department?.toLowerCase().includes(query)
        );
    });

    const reset = () => {
        setEditingId(null);
        setStudentSearch('');
        setTeamPlayerInput('');
        setLogoPreview(null);
        if (isIndividual) {
            setEntryMode(registeredStudents.length > 0 ? 'account' : 'custom');
        }
        form.reset();
        form.clearErrors();
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        let currentCustomPlayers = [...form.data.player_names];
        if (!isIndividual && teamPlayerInput.trim()) {
            const pendingName = teamPlayerInput.trim();
            if (
                !rosterPlayers.some(
                    (p) => p.name.toLowerCase() === pendingName.toLowerCase(),
                ) &&
                (!templateLimits ||
                    rosterPlayers.length < templateLimits.max_players)
            ) {
                currentCustomPlayers.push(pendingName);
            }
        }

        const isAccountMode = isIndividual && entryMode === 'account';

        const payload = isIndividual
            ? {
                  name: form.data.name.trim() || undefined,
                  competition_team_id: form.data.competition_team_id || null,
                  student_id:
                      isAccountMode && form.data.student_id
                          ? Number(form.data.student_id)
                          : null,
                  department: form.data.department || null,
                  logo: form.data.logo,
                  remove_logo: form.data.remove_logo ? (1 as any) : (0 as any),
                  eligibility_verified: form.data.eligibility_verified
                      ? (1 as any)
                      : (0 as any),
                  eligibility_verification_notes:
                      form.data.eligibility_verification_notes,
              }
            : {
                  name: form.data.name,
                  competition_team_id: form.data.competition_team_id || null,
                  department: form.data.department || null,
                  student_ids: form.data.student_ids,
                  player_names: currentCustomPlayers,
                  logo: form.data.logo,
                  remove_logo: form.data.remove_logo ? (1 as any) : (0 as any),
                  eligibility_verified: form.data.eligibility_verified
                      ? (1 as any)
                      : (0 as any),
                  eligibility_verification_notes:
                      form.data.eligibility_verification_notes,
              };

        if (editingId) {
            form.transform(() => ({
                ...payload,
                _method: 'PATCH',
            }));
            form.post(update.url({ ...route, team: editingId }), {
                preserveScroll: true,
                onSuccess: reset,
            });
            return;
        }

        form.transform(() => payload);
        form.post(store.url(route), {
            preserveScroll: true,
            onSuccess: reset,
        });
    };

    const edit = (participant: SportTeamResource) => {
        setEditingId(participant.id);
        setLogoPreview(null);
        setTeamPlayerInput('');
        const hasLinkedStudent = Boolean(participant.member_ids?.[0]);
        if (isIndividual) {
            setEntryMode(hasLinkedStudent ? 'account' : 'custom');
        }

        const memberIds = participant.member_ids ?? [];
        let customNames: string[] = participant.custom_member_names ?? [];
        if (participant.players && participant.players.length > 0) {
            customNames = participant.players
                .filter((p) => !p.is_account)
                .map((p) => p.name);
        } else if (
            customNames.length === 0 &&
            participant.member_names &&
            participant.member_names.length > memberIds.length
        ) {
            customNames = participant.member_names.slice(memberIds.length);
        }

        form.setData({
            name: participant.name,
            competition_team_id: participant.competition_team_id ?? null,
            department: participant.department ?? '',
            student_id: memberIds[0] ? String(memberIds[0]) : '',
            student_ids: memberIds,
            player_names: customNames,
            logo: null,
            remove_logo: false,
            eligibility_verified: participant.eligibility_verified ?? false,
            eligibility_verification_notes:
                participant.eligibility_verification_notes ?? '',
        });
        form.clearErrors();
    };

    const [confirmRemoveTeam, setConfirmRemoveTeam] =
        useState<SportTeamResource | null>(null);
    const [confirmWithdrawTeam, setConfirmWithdrawTeam] =
        useState<SportTeamResource | null>(null);

    const handleConfirmRemove = () => {
        if (!confirmRemoveTeam) return;
        const participant = confirmRemoveTeam;
        setConfirmRemoveTeam(null);
        router.delete(destroy.url({ ...route, team: participant.id }), {
            preserveScroll: true,
        });
    };

    const handleConfirmWithdraw = () => {
        if (!confirmWithdrawTeam) return;
        const participant = confirmWithdrawTeam;
        setConfirmWithdrawTeam(null);
        router.post(
            withdraw.url({ ...route, team: participant.id }),
            {},
            {
                preserveScroll: true,
            },
        );
    };

    const handleDeclareTeam = (e: FormEvent) => {
        e.preventDefault();
        if (!newTeamName.trim()) return;
        setIsDeclaringTeam(true);
        router.post(
            `/organization/events/${eventId}/competition-teams`,
            {
                name: newTeamName.trim(),
                code: newTeamCode.trim() || undefined,
                color: newTeamColor || undefined,
                department: newTeamDept || undefined,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    form.setData('name', newTeamName.trim());
                    if (newTeamDept) {
                        form.setData('department', newTeamDept);
                    }
                    setNewTeamName('');
                    setNewTeamCode('');
                    setNewTeamColor('#3b82f6');
                    setNewTeamDept('');
                    setIsDeclareTeamModalOpen(false);
                    setIsDeclaringTeam(false);
                },
                onError: () => {
                    setIsDeclaringTeam(false);
                },
            },
        );
    };

    return (
        <div
            className={
                readOnly
                    ? 'grid gap-6'
                    : 'grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]'
            }
        >
            {!readOnly && (
                <Card className="h-fit">
                    <CardHeader>
                        <CardTitle>
                            {editingId ? `Edit ${label}` : `Add ${label}`}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="space-y-4">
                            {isIndividual ? (
                                <div className="space-y-4">
                                    {/* Declared Team / Delegation Selector */}
                                    {declaredTeams.length > 0 && (
                                        <div className="grid gap-2">
                                            <div className="flex items-center justify-between">
                                                <Label htmlFor="individual-declared-team">
                                                    Team / Delegation{' '}
                                                    <span className="text-destructive">
                                                        *
                                                    </span>
                                                </Label>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setIsDeclareTeamModalOpen(
                                                            true,
                                                        )
                                                    }
                                                    className="cursor-pointer text-xs font-medium text-primary hover:underline"
                                                >
                                                    + Declare New Team
                                                </button>
                                            </div>
                                            <Select
                                                value={
                                                    form.data
                                                        .competition_team_id
                                                        ? String(
                                                              form.data
                                                                  .competition_team_id,
                                                          )
                                                        : ''
                                                }
                                                onValueChange={(val) => {
                                                    const team =
                                                        declaredTeams.find(
                                                            (t) =>
                                                                String(t.id) ===
                                                                val,
                                                        );
                                                    form.setData((prev) => ({
                                                        ...prev,
                                                        competition_team_id:
                                                            team
                                                                ? team.id
                                                                : null,
                                                        department:
                                                            team?.department ||
                                                            prev.department ||
                                                            '',
                                                    }));
                                                }}
                                            >
                                                <SelectTrigger
                                                    id="individual-declared-team"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Select representing team..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {declaredTeams.map((t) => (
                                                        <SelectItem
                                                            key={t.id}
                                                            value={String(t.id)}
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                {t.color && (
                                                                    <span
                                                                        className="size-2 shrink-0 rounded-full"
                                                                        style={{
                                                                            backgroundColor:
                                                                                t.color,
                                                                        }}
                                                                    />
                                                                )}
                                                                <span className="font-medium">
                                                                    {t.name}
                                                                </span>
                                                                {t.code && (
                                                                    <span className="text-xs text-muted-foreground">
                                                                        (
                                                                        {t.code}
                                                                        )
                                                                    </span>
                                                                )}
                                                                {t.department && (
                                                                    <span className="text-xs text-muted-foreground">
                                                                        ·{' '}
                                                                        {
                                                                            t.department
                                                                        }
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={
                                                    form.errors
                                                        .competition_team_id
                                                }
                                            />
                                        </div>
                                    )}

                                    {/* Toggle Mode: Mention Account vs Type Name Directly */}
                                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted/60 p-1 text-xs font-medium text-muted-foreground">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEntryMode('account');
                                                form.clearErrors('name');
                                            }}
                                            className={cn(
                                                'flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 transition-all',
                                                entryMode === 'account'
                                                    ? 'bg-background font-semibold text-foreground shadow-xs'
                                                    : 'hover:text-foreground',
                                            )}
                                        >
                                            <AtSign className="size-3.5 text-primary" />
                                            Mention Account
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEntryMode('custom');
                                                form.setData('student_id', '');
                                                form.clearErrors('student_id');
                                            }}
                                            className={cn(
                                                'flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 transition-all',
                                                entryMode === 'custom'
                                                    ? 'bg-background font-semibold text-foreground shadow-xs'
                                                    : 'hover:text-foreground',
                                            )}
                                        >
                                            <UserPlus className="size-3.5" />
                                            Type Name Directly
                                        </button>
                                    </div>

                                    {entryMode === 'account' ? (
                                        <div className="space-y-3">
                                            <div className="grid gap-2">
                                                <Label htmlFor="participant-student">
                                                    Registered student
                                                </Label>
                                                <Input
                                                    value={studentSearch}
                                                    onChange={(event) =>
                                                        setStudentSearch(
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="Search name, student number, or department"
                                                    aria-label="Search registered students"
                                                />
                                                <Select
                                                    value={form.data.student_id}
                                                    onValueChange={(value) => {
                                                        const selected =
                                                            registeredStudents.find(
                                                                (s) =>
                                                                    String(
                                                                        s.id,
                                                                    ) === value,
                                                            );
                                                        if (selected) {
                                                            form.setData(
                                                                (prev) => ({
                                                                    ...prev,
                                                                    student_id:
                                                                        value,
                                                                    name: selected.name,
                                                                    department:
                                                                        selected.department ||
                                                                        prev.department,
                                                                }),
                                                            );
                                                        } else {
                                                            form.setData(
                                                                'student_id',
                                                                value,
                                                            );
                                                        }
                                                    }}
                                                >
                                                    <SelectTrigger
                                                        id="participant-student"
                                                        className="w-full"
                                                    >
                                                        <SelectValue placeholder="Select a registered student" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {visibleStudents.map(
                                                            (student) => {
                                                                const isCurrent =
                                                                    participants.find(
                                                                        (
                                                                            item,
                                                                        ) =>
                                                                            item.id ===
                                                                            editingId,
                                                                    )
                                                                        ?.member_ids?.[0] ===
                                                                    student.id;

                                                                return (
                                                                    <SelectItem
                                                                        key={
                                                                            student.id
                                                                        }
                                                                        value={String(
                                                                            student.id,
                                                                        )}
                                                                        disabled={
                                                                            student.is_assigned &&
                                                                            !isCurrent
                                                                        }
                                                                    >
                                                                        {
                                                                            student.name
                                                                        }
                                                                        {student.student_number
                                                                            ? ` · ${student.student_number}`
                                                                            : ''}
                                                                        {student.department
                                                                            ? ` (${student.department})`
                                                                            : ''}
                                                                    </SelectItem>
                                                                );
                                                            },
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                                <InputError
                                                    message={
                                                        form.errors.student_id
                                                    }
                                                />
                                                {registeredStudents.length ===
                                                    0 && (
                                                    <div className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/40 p-2.5 text-xs text-muted-foreground">
                                                        <span>
                                                            No registered
                                                            students available.
                                                        </span>
                                                        <Button
                                                            type="button"
                                                            variant="link"
                                                            size="sm"
                                                            className="h-auto p-0 text-xs font-medium text-primary"
                                                            onClick={() =>
                                                                setEntryMode(
                                                                    'custom',
                                                                )
                                                            }
                                                        >
                                                            Type name directly
                                                            &rarr;
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>

                                            {form.data.student_id && (
                                                <div className="space-y-1 rounded-xl border border-primary/20 bg-primary/5 p-2.5 text-xs">
                                                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                                                        <UserCheck className="size-3.5 text-primary" />
                                                        <span>
                                                            Linked Student
                                                            Account
                                                        </span>
                                                    </div>
                                                    <p className="text-muted-foreground">
                                                        {
                                                            registeredStudents.find(
                                                                (s) =>
                                                                    String(
                                                                        s.id,
                                                                    ) ===
                                                                    form.data
                                                                        .student_id,
                                                            )?.name
                                                        }
                                                        {registeredStudents.find(
                                                            (s) =>
                                                                String(s.id) ===
                                                                form.data
                                                                    .student_id,
                                                        )?.department &&
                                                            ` · ${
                                                                registeredStudents.find(
                                                                    (s) =>
                                                                        String(
                                                                            s.id,
                                                                        ) ===
                                                                        form
                                                                            .data
                                                                            .student_id,
                                                                )?.department
                                                            }`}
                                                    </p>
                                                </div>
                                            )}

                                            <div className="grid gap-2">
                                                <Label htmlFor="participant-display-name">
                                                    Display name{' '}
                                                    <span className="text-xs font-normal text-muted-foreground">
                                                        (optional override)
                                                    </span>
                                                </Label>
                                                <Input
                                                    id="participant-display-name"
                                                    value={form.data.name}
                                                    onChange={(event) =>
                                                        form.setData(
                                                            'name',
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="Leave blank to use student account name"
                                                />
                                                <InputError
                                                    message={form.errors.name}
                                                />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="grid gap-2">
                                                <Label htmlFor="participant-name">
                                                    Participant name{' '}
                                                    <span className="text-destructive">
                                                        *
                                                    </span>
                                                </Label>
                                                <Input
                                                    id="participant-name"
                                                    value={form.data.name}
                                                    onChange={(event) =>
                                                        form.setData(
                                                            'name',
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="e.g. Juan dela Cruz"
                                                    autoFocus={
                                                        entryMode === 'custom'
                                                    }
                                                />
                                                <InputError
                                                    message={form.errors.name}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* Optional avatar/photo */}
                                    <div className="grid gap-2 pt-1">
                                        <Label htmlFor="participant-photo">
                                            Photo / Avatar{' '}
                                            <span className="text-xs font-normal text-muted-foreground">
                                                (optional)
                                            </span>
                                        </Label>
                                        <div className="flex items-center gap-3">
                                            {logoPreview || currentTeamLogo ? (
                                                <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-background/80 p-0.5 shadow-sm">
                                                    <img
                                                        src={
                                                            logoPreview ||
                                                            currentTeamLogo!
                                                        }
                                                        alt="Photo Preview"
                                                        className="size-full rounded-lg object-contain"
                                                    />
                                                </div>
                                            ) : (
                                                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/30 text-muted-foreground">
                                                    <Upload className="size-4" />
                                                </div>
                                            )}
                                            <div className="flex flex-1 flex-col gap-1">
                                                <Input
                                                    id="participant-photo"
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                                    onChange={(e) => {
                                                        const file =
                                                            e.target.files?.[0];
                                                        if (file) {
                                                            form.setData(
                                                                'logo',
                                                                file,
                                                            );
                                                            form.setData(
                                                                'remove_logo',
                                                                false,
                                                            );
                                                            setLogoPreview(
                                                                URL.createObjectURL(
                                                                    file,
                                                                ),
                                                            );
                                                        }
                                                    }}
                                                    className="text-xs"
                                                />
                                                {(logoPreview ||
                                                    currentTeamLogo) && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-5 w-fit px-1.5 text-[10px] text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                        onClick={() => {
                                                            form.setData(
                                                                'logo',
                                                                null,
                                                            );
                                                            form.setData(
                                                                'remove_logo',
                                                                true,
                                                            );
                                                            setLogoPreview(
                                                                null,
                                                            );
                                                        }}
                                                    >
                                                        Remove photo
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                        <InputError
                                            message={form.errors.logo}
                                        />
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="grid gap-2">
                                        <div className="flex items-center justify-between">
                                            <Label htmlFor="participant-name">
                                                Team name
                                            </Label>
                                            {declaredTeams.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setIsDeclareTeamModalOpen(
                                                            true,
                                                        )
                                                    }
                                                    className="cursor-pointer text-xs font-medium text-primary hover:underline"
                                                >
                                                    + Declare New Team
                                                </button>
                                            )}
                                        </div>
                                        {declaredTeams.length > 0 ? (
                                            <Select
                                                value={form.data.name}
                                                onValueChange={(val) => {
                                                    const team =
                                                        declaredTeams.find(
                                                            (t) =>
                                                                t.name === val,
                                                        );
                                                    form.setData((prev) => ({
                                                        ...prev,
                                                        name: val,
                                                        competition_team_id:
                                                            team?.id || null,
                                                        department:
                                                            team?.department ||
                                                            '',
                                                    }));
                                                }}
                                            >
                                                <SelectTrigger
                                                    id="participant-name"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Select from declared teams..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {declaredTeams.map((t) => {
                                                        const isAlreadyAdded =
                                                            participants.some(
                                                                (p) =>
                                                                    p.name.toLowerCase() ===
                                                                        t.name.toLowerCase() &&
                                                                    p.id !==
                                                                        editingId,
                                                            );
                                                        return (
                                                            <SelectItem
                                                                key={t.id}
                                                                value={t.name}
                                                                disabled={
                                                                    isAlreadyAdded
                                                                }
                                                            >
                                                                <div className="flex items-center gap-2">
                                                                    <span>
                                                                        {t.name}
                                                                    </span>
                                                                    {t.code && (
                                                                        <span className="text-xs text-muted-foreground">
                                                                            (
                                                                            {
                                                                                t.code
                                                                            }
                                                                            )
                                                                        </span>
                                                                    )}
                                                                    {isAlreadyAdded && (
                                                                        <span className="text-[10px] text-muted-foreground italic">
                                                                            (Already
                                                                            entered)
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </SelectItem>
                                                        );
                                                    })}
                                                </SelectContent>
                                            </Select>
                                        ) : (
                                            <Input
                                                id="participant-name"
                                                value={form.data.name}
                                                onChange={(event) =>
                                                    form.setData(
                                                        'name',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="e.g. CCS Blue Eagles"
                                            />
                                        )}
                                        <InputError
                                            message={form.errors.name}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="participant-logo">
                                            Team logo (optional)
                                        </Label>
                                        <div className="flex items-center gap-3">
                                            {logoPreview || currentTeamLogo ? (
                                                <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-background/80 p-0.5 shadow-sm">
                                                    <img
                                                        src={
                                                            logoPreview ||
                                                            currentTeamLogo!
                                                        }
                                                        alt="Logo Preview"
                                                        className="size-full rounded-lg object-contain"
                                                    />
                                                </div>
                                            ) : (
                                                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/30 text-muted-foreground">
                                                    <Upload className="size-4" />
                                                </div>
                                            )}
                                            <div className="flex flex-1 flex-col gap-1">
                                                <Input
                                                    id="participant-logo"
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                                    onChange={(e) => {
                                                        const file =
                                                            e.target.files?.[0];
                                                        if (file) {
                                                            form.setData(
                                                                'logo',
                                                                file,
                                                            );
                                                            form.setData(
                                                                'remove_logo',
                                                                false,
                                                            );
                                                            setLogoPreview(
                                                                URL.createObjectURL(
                                                                    file,
                                                                ),
                                                            );
                                                        }
                                                    }}
                                                    className="text-xs"
                                                />
                                                {(logoPreview ||
                                                    currentTeamLogo) && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-5 w-fit px-1.5 text-[10px] text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                        onClick={() => {
                                                            form.setData(
                                                                'logo',
                                                                null,
                                                            );
                                                            form.setData(
                                                                'remove_logo',
                                                                true,
                                                            );
                                                            setLogoPreview(
                                                                null,
                                                            );
                                                        }}
                                                    >
                                                        Remove logo
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                        <InputError
                                            message={form.errors.logo}
                                        />
                                    </div>

                                    {showDepartmentField &&
                                        declaredTeams.length === 0 && (
                                            <div className="grid gap-2">
                                                <Label htmlFor="participant-department">
                                                    Department
                                                </Label>
                                                <Select
                                                    value={form.data.department}
                                                    onValueChange={(value) =>
                                                        form.setData(
                                                            'department',
                                                            value,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id="participant-department"
                                                        className="w-full"
                                                    >
                                                        <SelectValue placeholder="Select department" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {departmentOptions.map(
                                                            (department) => (
                                                                <SelectItem
                                                                    key={
                                                                        department.code
                                                                    }
                                                                    value={
                                                                        department.code
                                                                    }
                                                                >
                                                                    {
                                                                        department.code
                                                                    }{' '}
                                                                    —{' '}
                                                                    {
                                                                        department.label
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                                <InputError
                                                    message={
                                                        form.errors.department
                                                    }
                                                />
                                            </div>
                                        )}

                                    <div className="grid gap-2">
                                        <div className="flex items-center justify-between">
                                            <Label>Team players</Label>
                                            {templateLimits && (
                                                <span
                                                    className={cn(
                                                        'text-xs font-semibold',
                                                        rosterPlayers.length >
                                                            templateLimits.max_players
                                                            ? 'text-destructive'
                                                            : 'text-primary',
                                                    )}
                                                >
                                                    {rosterPlayers.length} /{' '}
                                                    {templateLimits.max_players}{' '}
                                                    players (min:{' '}
                                                    {templateLimits.min_players}
                                                    )
                                                </span>
                                            )}
                                        </div>

                                        {/* Added Players List Chips */}
                                        {rosterPlayers.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 rounded-lg border bg-muted/20 p-2">
                                                {rosterPlayers.map((player) => (
                                                    <Badge
                                                        key={player.key}
                                                        variant="secondary"
                                                        className="gap-1.5 border bg-background py-1 pr-1 pl-2.5 text-xs font-medium shadow-xs"
                                                    >
                                                        {player.isAccount ? (
                                                            <UserCheck className="size-3 shrink-0 text-primary" />
                                                        ) : (
                                                            <User className="size-3 shrink-0 text-muted-foreground" />
                                                        )}
                                                        <span className="max-w-[160px] truncate">
                                                            {player.name}
                                                        </span>
                                                        {player.isAccount && (
                                                            <span className="text-[10px] font-normal text-primary/80">
                                                                (Account)
                                                            </span>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleRemovePlayer(
                                                                    player,
                                                                )
                                                            }
                                                            disabled={
                                                                form.processing
                                                            }
                                                            className="ml-0.5 cursor-pointer rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                                            aria-label={`Remove ${player.name}`}
                                                        >
                                                            <X className="size-3" />
                                                        </button>
                                                    </Badge>
                                                ))}
                                            </div>
                                        )}

                                        {/* Type Name Directly Input */}
                                        <div className="space-y-1.5">
                                            <div className="flex gap-2">
                                                <Input
                                                    value={teamPlayerInput}
                                                    onChange={(event) =>
                                                        setTeamPlayerInput(
                                                            event.target.value,
                                                        )
                                                    }
                                                    onKeyDown={(event) => {
                                                        if (
                                                            event.key ===
                                                            'Enter'
                                                        ) {
                                                            event.preventDefault();
                                                            handleAddPlayerByName();
                                                        }
                                                    }}
                                                    placeholder="Type player name..."
                                                    aria-label="Add player by name"
                                                    disabled={
                                                        Boolean(
                                                            templateLimits &&
                                                            rosterPlayers.length >=
                                                                templateLimits.max_players,
                                                        ) || form.processing
                                                    }
                                                />
                                                <Button
                                                    type="button"
                                                    variant="secondary"
                                                    onClick={() =>
                                                        handleAddPlayerByName()
                                                    }
                                                    disabled={
                                                        !teamPlayerInput.trim() ||
                                                        Boolean(
                                                            templateLimits &&
                                                            rosterPlayers.length >=
                                                                templateLimits.max_players,
                                                        ) ||
                                                        form.processing
                                                    }
                                                    className="shrink-0 cursor-pointer"
                                                >
                                                    <UserPlus className="mr-1 size-3.5" />
                                                    Add Player
                                                </Button>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                Type player name and press Enter
                                                or click Add Player. Mentioning
                                                an account is not required.
                                            </p>
                                        </div>

                                        {/* Suggestions for matching registered student accounts */}
                                        {teamPlayerInput.trim() !== '' &&
                                            matchingAccountStudents.length >
                                                0 && (
                                                <div className="space-y-1 rounded-md border bg-muted/20 p-2">
                                                    <p className="text-[11px] font-medium text-muted-foreground">
                                                        Matching registered
                                                        accounts (optional):
                                                    </p>
                                                    <div className="max-h-32 space-y-1 overflow-y-auto">
                                                        {matchingAccountStudents.map(
                                                            (student) => {
                                                                const isAlreadyInTeam =
                                                                    form.data.student_ids.includes(
                                                                        student.id,
                                                                    );
                                                                const isCurrentTeamMember =
                                                                    participants
                                                                        .find(
                                                                            (
                                                                                item,
                                                                            ) =>
                                                                                item.id ===
                                                                                editingId,
                                                                        )
                                                                        ?.member_ids?.includes(
                                                                            student.id,
                                                                        ) ??
                                                                    false;
                                                                const atLimit =
                                                                    Boolean(
                                                                        templateLimits &&
                                                                        rosterPlayers.length >=
                                                                            templateLimits.max_players &&
                                                                        !isAlreadyInTeam,
                                                                    );

                                                                return (
                                                                    <div
                                                                        key={
                                                                            student.id
                                                                        }
                                                                        className="flex items-center justify-between rounded p-1.5 text-xs transition-colors hover:bg-background"
                                                                    >
                                                                        <span className="flex items-center gap-1.5 truncate">
                                                                            <UserCheck className="size-3 shrink-0 text-primary" />
                                                                            <span className="truncate font-medium">
                                                                                {
                                                                                    student.name
                                                                                }
                                                                            </span>
                                                                            {student.student_number && (
                                                                                <span className="shrink-0 text-[11px] text-muted-foreground">
                                                                                    (
                                                                                    {
                                                                                        student.student_number
                                                                                    }
                                                                                    )
                                                                                </span>
                                                                            )}
                                                                        </span>
                                                                        <Button
                                                                            type="button"
                                                                            variant="ghost"
                                                                            size="sm"
                                                                            onClick={() =>
                                                                                handleToggleAccountStudent(
                                                                                    student,
                                                                                )
                                                                            }
                                                                            disabled={
                                                                                isAlreadyInTeam ||
                                                                                (student.is_assigned &&
                                                                                    !isCurrentTeamMember) ||
                                                                                atLimit ||
                                                                                form.processing
                                                                            }
                                                                            className="h-6 cursor-pointer px-2 text-[11px] text-primary"
                                                                        >
                                                                            {isAlreadyInTeam
                                                                                ? 'Added'
                                                                                : '+ Link Account'}
                                                                        </Button>
                                                                    </div>
                                                                );
                                                            },
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                        {/* Optional accordion to browse registered students */}
                                        {registeredStudents.length > 0 && (
                                            <div className="pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setIsBrowseAccountsOpen(
                                                            !isBrowseAccountsOpen,
                                                        )
                                                    }
                                                    className="flex cursor-pointer items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                                                >
                                                    {isBrowseAccountsOpen ? (
                                                        <ChevronUp className="size-3" />
                                                    ) : (
                                                        <ChevronDown className="size-3" />
                                                    )}
                                                    <span>
                                                        {isBrowseAccountsOpen
                                                            ? 'Hide registered students'
                                                            : 'Browse registered student accounts'}{' '}
                                                        (
                                                        {
                                                            registeredStudents.length
                                                        }
                                                        )
                                                    </span>
                                                </button>

                                                {isBrowseAccountsOpen && (
                                                    <div className="mt-2 space-y-2">
                                                        <Input
                                                            value={
                                                                studentSearch
                                                            }
                                                            onChange={(event) =>
                                                                setStudentSearch(
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                            placeholder="Filter accounts by name, student number..."
                                                            className="h-8 text-xs"
                                                        />
                                                        <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-md border p-2 text-xs">
                                                            {visibleStudents.map(
                                                                (student) => {
                                                                    const isCurrentTeamMember =
                                                                        participants
                                                                            .find(
                                                                                (
                                                                                    item,
                                                                                ) =>
                                                                                    item.id ===
                                                                                    editingId,
                                                                            )
                                                                            ?.member_ids?.includes(
                                                                                student.id,
                                                                            ) ??
                                                                        false;
                                                                    const isSelected =
                                                                        form.data.student_ids.includes(
                                                                            student.id,
                                                                        );
                                                                    const atLimit =
                                                                        Boolean(
                                                                            templateLimits &&
                                                                            rosterPlayers.length >=
                                                                                templateLimits.max_players &&
                                                                            !isSelected,
                                                                        );

                                                                    return (
                                                                        <label
                                                                            key={
                                                                                student.id
                                                                            }
                                                                            className={cn(
                                                                                'flex items-center gap-2 rounded p-1 transition-colors hover:bg-muted/40',
                                                                                atLimit &&
                                                                                    !isSelected
                                                                                    ? 'cursor-not-allowed opacity-50'
                                                                                    : 'cursor-pointer',
                                                                            )}
                                                                        >
                                                                            <Checkbox
                                                                                checked={
                                                                                    isSelected
                                                                                }
                                                                                disabled={
                                                                                    (student.is_assigned &&
                                                                                        !isCurrentTeamMember) ||
                                                                                    atLimit ||
                                                                                    form.processing
                                                                                }
                                                                                onCheckedChange={() =>
                                                                                    handleToggleAccountStudent(
                                                                                        student,
                                                                                    )
                                                                                }
                                                                            />
                                                                            <span className="truncate">
                                                                                {
                                                                                    student.name
                                                                                }
                                                                                {student.student_number
                                                                                    ? ` · ${student.student_number}`
                                                                                    : ''}
                                                                            </span>
                                                                        </label>
                                                                    );
                                                                },
                                                            )}
                                                            {visibleStudents.length ===
                                                                0 && (
                                                                <p className="p-1 text-xs text-muted-foreground">
                                                                    No
                                                                    registered
                                                                    students
                                                                    match
                                                                    filter.
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <InputError
                                            message={
                                                form.errors.student_ids ||
                                                form.errors.player_names
                                            }
                                        />
                                    </div>
                                </>
                            )}

                            <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-3">
                                <label className="flex items-start gap-3 text-sm">
                                    <Checkbox
                                        checked={form.data.eligibility_verified}
                                        onCheckedChange={(checked) =>
                                            form.setData(
                                                'eligibility_verified',
                                                checked === true,
                                            )
                                        }
                                    />
                                    <span>
                                        <strong className="block">
                                            Eligibility documents verified
                                        </strong>
                                        <span className="text-xs text-muted-foreground">
                                            Confirms school ID, medical
                                            certificate, parental consent,
                                            enrollment, uniform/parade, and
                                            varsity restrictions were checked by
                                            the organizer.
                                        </span>
                                    </span>
                                </label>
                                <Input
                                    value={
                                        form.data.eligibility_verification_notes
                                    }
                                    onChange={(event) =>
                                        form.setData(
                                            'eligibility_verification_notes',
                                            event.target.value,
                                        )
                                    }
                                    placeholder="Optional verification notes"
                                />
                            </div>

                            <div className="flex gap-2">
                                <Button
                                    type="submit"
                                    disabled={
                                        form.processing ||
                                        (isIndividual
                                            ? (declaredTeams.length > 0 &&
                                                  !form.data
                                                      .competition_team_id) ||
                                              (entryMode === 'account'
                                                  ? !form.data.student_id
                                                  : !form.data.name.trim())
                                            : (declaredTeams.length > 0 &&
                                                  !form.data
                                                      .competition_team_id) ||
                                              !form.data.name.trim())
                                    }
                                >
                                    <Plus className="size-4" />
                                    {editingId
                                        ? `Update ${label}`
                                        : `Add ${label}`}
                                </Button>
                                {editingId && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={reset}
                                    >
                                        Cancel
                                    </Button>
                                )}
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold">
                        {isIndividual ? 'Individuals' : 'Teams'} (
                        {participants.length})
                    </h3>
                    <Badge variant="secondary" className="capitalize">
                        {format}
                    </Badge>
                </div>

                {participants.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                            {isIndividual ? (
                                <UserRound className="size-10 text-muted-foreground/40" />
                            ) : (
                                <Users className="size-10 text-muted-foreground/40" />
                            )}
                            <div>
                                <p className="font-semibold">
                                    No {label.toLowerCase()}s yet
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Add at least two to generate tournament
                                    fixtures.
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {participants.map((participant) => (
                            <Card key={participant.id}>
                                <CardContent className="flex items-start justify-between gap-3 pt-6">
                                    <div className="flex min-w-0 items-start gap-3">
                                        {participant.logo_url && (
                                            <div className="relative mt-0.5 size-10 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-background p-0.5 shadow-sm">
                                                <img
                                                    src={participant.logo_url}
                                                    alt={participant.name}
                                                    className="size-full rounded-lg object-contain"
                                                />
                                            </div>
                                        )}
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p className="truncate font-semibold">
                                                    {participant.name}
                                                </p>
                                                {participant.qualification_status ===
                                                    'disqualified' && (
                                                    <Badge
                                                        variant="destructive"
                                                        className="h-4 shrink-0 py-0 text-[10px] font-bold uppercase"
                                                    >
                                                        Withdrawn
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                                                {isIndividual &&
                                                    (() => {
                                                        const team =
                                                            participant.competition_team ||
                                                            declaredTeams.find(
                                                                (t) =>
                                                                    t.id ===
                                                                    participant.competition_team_id,
                                                            );
                                                        if (!team) return null;
                                                        return (
                                                            <Badge
                                                                variant="outline"
                                                                className="h-4 gap-1 rounded border-primary/30 bg-primary/10 py-0 text-[10px] font-medium text-primary"
                                                            >
                                                                <Shield className="size-2.5 shrink-0" />
                                                                <span>
                                                                    {team.name}
                                                                </span>
                                                                {team.code && (
                                                                    <span className="opacity-75">
                                                                        (
                                                                        {
                                                                            team.code
                                                                        }
                                                                        )
                                                                    </span>
                                                                )}
                                                            </Badge>
                                                        );
                                                    })()}
                                                {participant.department && (
                                                    <p className="text-xs text-muted-foreground">
                                                        {participant.department}
                                                    </p>
                                                )}
                                                {isIndividual &&
                                                    (participant.member_ids &&
                                                    participant.member_ids
                                                        .length > 0 ? (
                                                        <Badge
                                                            variant="outline"
                                                            className="h-4 gap-1 border-primary/30 bg-primary/5 py-0 text-[10px] font-normal text-primary"
                                                        >
                                                            <UserCheck className="size-2.5" />
                                                            Account Linked
                                                        </Badge>
                                                    ) : (
                                                        <Badge
                                                            variant="secondary"
                                                            className="h-4 gap-1 py-0 text-[10px] font-normal text-muted-foreground"
                                                        >
                                                            <User className="size-2.5" />
                                                            Direct Name
                                                        </Badge>
                                                    ))}
                                            </div>
                                            {!isIndividual &&
                                                participant.member_names &&
                                                participant.member_names
                                                    .length > 0 && (
                                                    <p className="mt-2 text-sm text-muted-foreground">
                                                        {participant.member_names.join(
                                                            ', ',
                                                        )}
                                                    </p>
                                                )}
                                        </div>
                                    </div>
                                    {!readOnly && (
                                        <div className="flex shrink-0 gap-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() =>
                                                    edit(participant)
                                                }
                                                aria-label={`Edit ${participant.name}`}
                                            >
                                                <Pencil className="size-4" />
                                            </Button>
                                            {participant.qualification_status !==
                                                'disqualified' && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() =>
                                                        setConfirmWithdrawTeam(
                                                            participant,
                                                        )
                                                    }
                                                    title="Withdraw / Disqualify participant"
                                                    aria-label={`Withdraw ${participant.name}`}
                                                >
                                                    <UserX className="size-4 text-orange-500" />
                                                </Button>
                                            )}
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() =>
                                                    setConfirmRemoveTeam(
                                                        participant,
                                                    )
                                                }
                                                aria-label={`Remove ${participant.name}`}
                                            >
                                                <Trash2 className="size-4 text-destructive" />
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            {/* Modal: Confirm Remove Participant */}
            <Dialog
                open={Boolean(confirmRemoveTeam)}
                onOpenChange={(open) => !open && setConfirmRemoveTeam(null)}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                            <AlertTriangle className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">
                            Remove {label}?
                        </DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Are you sure you want to remove{' '}
                            <span className="font-semibold text-foreground">
                                {confirmRemoveTeam?.name}
                            </span>{' '}
                            from this tournament?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2 sm:justify-center">
                        <Button
                            variant="outline"
                            onClick={() => setConfirmRemoveTeam(null)}
                            className="rounded-xl"
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleConfirmRemove}
                            className="rounded-xl"
                        >
                            Remove {label}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal: Confirm Withdraw Participant */}
            <Dialog
                open={Boolean(confirmWithdrawTeam)}
                onOpenChange={(open) => !open && setConfirmWithdrawTeam(null)}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-orange-500/10 text-orange-500">
                            <UserX className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">
                            Withdraw / Disqualify {label}?
                        </DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Mark{' '}
                            <span className="font-semibold text-foreground">
                                {confirmWithdrawTeam?.name}
                            </span>{' '}
                            as Disqualified/Withdrawn? All remaining scheduled
                            matches will be auto-forfeited.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 gap-2 sm:justify-center">
                        <Button
                            variant="outline"
                            onClick={() => setConfirmWithdrawTeam(null)}
                            className="rounded-xl"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleConfirmWithdraw}
                            className="gap-2 rounded-xl bg-orange-600 text-white hover:bg-orange-700"
                        >
                            <UserX className="h-4 w-4" /> Withdraw {label}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {/* Modal: Declare Team */}
            <Dialog
                open={isDeclareTeamModalOpen}
                onOpenChange={setIsDeclareTeamModalOpen}
            >
                <DialogContent className="rounded-2xl sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-lg">
                            Declare Competition Team
                        </DialogTitle>
                        <DialogDescription className="text-sm">
                            Declare an official team for this competition. Once
                            declared, it can be assigned to this sport and any
                            other sport in this competition.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="grid gap-2">
                            <Label htmlFor="declare-team-name">
                                Team Name{' '}
                                <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="declare-team-name"
                                value={newTeamName}
                                onChange={(e) => setNewTeamName(e.target.value)}
                                placeholder="e.g. Zephyr, CCS Phoenix, Blue Knights"
                                autoFocus
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="grid gap-2">
                                <Label htmlFor="declare-team-code">
                                    Team Code / Tag
                                </Label>
                                <Input
                                    id="declare-team-code"
                                    value={newTeamCode}
                                    onChange={(e) =>
                                        setNewTeamCode(e.target.value)
                                    }
                                    placeholder="e.g. ZPH, CCS"
                                    maxLength={10}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="declare-team-color">
                                    Team Color
                                </Label>
                                <div className="flex items-center gap-2">
                                    <input
                                        id="declare-team-color"
                                        type="color"
                                        value={newTeamColor}
                                        onChange={(e) =>
                                            setNewTeamColor(e.target.value)
                                        }
                                        className="h-9 w-12 cursor-pointer rounded-lg border border-input bg-background p-0.5"
                                    />
                                    <Input
                                        value={newTeamColor}
                                        onChange={(e) =>
                                            setNewTeamColor(e.target.value)
                                        }
                                        placeholder="#0ea5e9"
                                        className="font-mono text-xs uppercase"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                    <DialogFooter className="gap-2 sm:justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsDeclareTeamModalOpen(false)}
                            disabled={isDeclaringTeam}
                            className="rounded-xl"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={handleDeclareTeam}
                            disabled={isDeclaringTeam || !newTeamName.trim()}
                            className="gap-2 rounded-xl"
                        >
                            {isDeclaringTeam ? 'Declaring...' : 'Declare Team'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
