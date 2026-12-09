import { useCompetitionEditor } from '@/components/competition/competition-live-region';
import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    AtSign,
    ChevronDown,
    ChevronUp,
    Lock,
    MoreHorizontal,
    Pencil,
    Plus,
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
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import {
    destroy,
    store,
    update,
    withdraw,
} from '@/actions/App/Http/Controllers/Organization/SportTeamController';
import InputError from '@/components/input-error';
import { TeamRosterCard } from '@/components/tournament/team-roster-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
    avatar?: string | null;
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
    sportType?: string | null;
    format: SportEventFormat;
    participants: SportTeamResource[];
    registeredStudents: RegisteredTournamentStudent[];
    departmentOptions: DepartmentOption[];
    showDepartmentField: boolean;
    readOnly?: boolean;
    lockedDisciplines?: string[];
    declaredTeams?: Array<{
        id: number;
        name: string;
        code?: string | null;
        color?: string | null;
        department?: string | null;
        logo_url?: string | null;
    }>;
    templateLimits?: {
        min_players: number;
        max_players: number;
        student_coaches: number;
        faculty_coaches: number;
    };
    divisions?: string[];
    activeDivision?: string;
    onSelectDivision?: (division: string) => void;
}

/**
 * Manage sport entrants, declared rosters and discipline-specific lineup editing.
 *
 * Local selection/search state is distinct from persisted roster locks. Server
 * requests recheck eligibility and participation caps; removing a participant
 * may also reconcile synthetic roster attendance.
 */
export function ParticipantManager({
    eventId,
    sportEventId,
    sportType,
    format,
    participants,
    registeredStudents,
    departmentOptions,
    showDepartmentField,
    readOnly = false,
    lockedDisciplines = [],
    declaredTeams = [],
    templateLimits,
    divisions = [],
    activeDivision = 'all',
    onSelectDivision,
}: ParticipantManagerProps) {
    const isIndividual = format === 'individual';
    const isChessTeam = !isIndividual && Boolean(sportType?.toLowerCase().includes('chess'));
    const label = isIndividual ? 'Individual' : 'Team';
    const [editingId, setEditingId] = useState<number | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const isActiveDivisionLocked =
        activeDivision !== 'all' && lockedDisciplines.includes(activeDivision);
    const isTeamLocked = (team: { name: string }): boolean => {
        const match = /\(([^)]+)\)\s*$/.exec(team.name);

        return match !== null && lockedDisciplines.includes(match[1]);
    };
    const [selectedDivisionOption, setSelectedDivisionOption] = useState<string>(
        activeDivision && activeDivision !== 'all' && divisions.includes(activeDivision)
            ? activeDivision
            : 'none',
    );

    useEffect(() => {
        if (activeDivision && activeDivision !== 'all' && divisions.includes(activeDivision)) {
            setSelectedDivisionOption(activeDivision);
        }
    }, [activeDivision, divisions]);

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
    });
    const route = { event: eventId, sportEvent: sportEventId };

    const editingParticipant = participants.find((p) => p.id === editingId);
    const selectedDeclaredTeamId = form.data.competition_team_id;
    const declaredAvatar = declaredTeams.find((team) => team.id === selectedDeclaredTeamId)?.logo_url ??
        (editingParticipant?.competition_team?.id === selectedDeclaredTeamId
            ? editingParticipant?.competition_team?.logo_url
            : null);
    const currentTeamLogo = form.data.remove_logo ? null : editingParticipant?.own_logo_url;
    const displayedLogo = declaredAvatar || logoPreview || currentTeamLogo;

    interface RosterPlayer {
        key: string;
        id?: number;
        name: string;
        isAccount: boolean;
        studentNumber?: string | null;
    }

    useCompetitionEditor(isFormOpen || isDeclareTeamModalOpen || isDeclaringTeam || form.processing);

    const [chessLineup, setChessLineup] = useState<RosterPlayer[]>([]);

    const syncChessLineupToForm = (nextLineup: RosterPlayer[]) => {
        setChessLineup(nextLineup);
        form.setData((prev) => ({
            ...prev,
            student_ids: nextLineup
                .filter((p) => p.isAccount && p.id !== undefined)
                .map((p) => p.id as number),
            player_names: nextLineup
                .filter((p) => !p.isAccount)
                .map((p) => p.name),
        }));
    };

    const moveChessPlayer = (index: number, delta: -1 | 1) => {
        const targetIndex = index + delta;
        if (targetIndex < 0 || targetIndex >= chessLineup.length) {
            return;
        }
        const next = [...chessLineup];
        const [moved] = next.splice(index, 1);
        next.splice(targetIndex, 0, moved);
        syncChessLineupToForm(next);
    };

    const rosterPlayers: RosterPlayer[] = useMemo(() => {
        if (isChessTeam) {
            return chessLineup;
        }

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
        isChessTeam,
        chessLineup,
        form.data.student_ids,
        form.data.player_names,
        registeredStudents,
        editingParticipant,
    ]);

    const handleRemovePlayer = (player: RosterPlayer) => {
        if (isChessTeam) {
            syncChessLineupToForm(chessLineup.filter((p) => p.key !== player.key));
            return;
        }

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

        if (isChessTeam) {
            syncChessLineupToForm([
                ...chessLineup,
                {
                    key: `custom-${Date.now()}-${raw}`,
                    name: raw,
                    isAccount: false,
                },
            ]);
            setTeamPlayerInput('');
            return;
        }

        form.setData('player_names', [...form.data.player_names, raw]);
        setTeamPlayerInput('');
    };

    // Roster account selection is local; server eligibility is rechecked when saving.
    const handleToggleAccountStudent = (student: {
        id: number;
        name: string;
        student_number?: string | null;
    }) => {
        const isSelected = form.data.student_ids.includes(student.id);
        if (isSelected) {
            if (isChessTeam) {
                syncChessLineupToForm(
                    chessLineup.filter((p) => !(p.isAccount && p.id === student.id)),
                );
                return;
            }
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
            if (isChessTeam) {
                syncChessLineupToForm([
                    ...chessLineup,
                    {
                        key: `account-${student.id}`,
                        id: student.id,
                        name: student.name,
                        isAccount: true,
                        studentNumber: student.student_number,
                    },
                ]);
                setTeamPlayerInput('');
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
        setChessLineup([]);
        if (isIndividual) {
            setEntryMode(registeredStudents.length > 0 ? 'account' : 'custom');
            setSelectedDivisionOption(
                activeDivision &&
                    activeDivision !== 'all' &&
                    divisions.includes(activeDivision)
                    ? activeDivision
                    : 'none',
            );
        }
        form.reset();
        form.clearErrors();
    };

    const closeForm = () => {
        reset();
        setIsFormOpen(false);
    };

    const handleFormOpenChange = (open: boolean) => {
        if (open) {
            setIsFormOpen(true);

            return;
        }

        closeForm();
    };

    const openAdd = () => {
        reset();
        setIsFormOpen(true);
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const currentCustomPlayers = [...form.data.player_names];
        const currentChessLineup = [...chessLineup];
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
                if (isChessTeam) {
                    currentChessLineup.push({
                        key: `custom-pending-${pendingName}`,
                        name: pendingName,
                        isAccount: false,
                    });
                }
            }
        }

        const isAccountMode = isIndividual && entryMode === 'account';

        let participantName: string | undefined = undefined;
        if (isIndividual) {
            const rawName = form.data.name.trim();
            const selectedStudent =
                isAccountMode && form.data.student_id
                    ? registeredStudents.find(
                          (s) => String(s.id) === form.data.student_id,
                      )
                    : null;
            const baseName = rawName || selectedStudent?.name || '';

            if (selectedDivisionOption && selectedDivisionOption !== 'none') {
                participantName = baseName
                    ? `${baseName} (${selectedDivisionOption})`
                    : undefined;
            } else {
                participantName = baseName || undefined;
            }
        }

        const payload = isIndividual
            ? {
                  name: participantName,
                  competition_team_id: form.data.competition_team_id || null,
                  student_id:
                      isAccountMode && form.data.student_id
                          ? Number(form.data.student_id)
                          : null,
                  department: form.data.department || null,
                  logo: declaredAvatar ? null : form.data.logo,
                  remove_logo: Number(!declaredAvatar && form.data.remove_logo),
              }
            : {
                  name: form.data.name,
                  competition_team_id: form.data.competition_team_id || null,
                  department: form.data.department || null,
                  student_ids: form.data.student_ids,
                  player_names: currentCustomPlayers,
                  ...(isChessTeam
                      ? {
                            player_lineup: currentChessLineup.map((item, idx) => ({
                                student_id: item.isAccount ? (item.id ?? null) : null,
                                name: item.isAccount ? null : item.name,
                                lineup_role: `board_${idx + 1}`,
                            })),
                        }
                      : {}),
                  logo: declaredAvatar ? null : form.data.logo,
                  remove_logo: Number(!declaredAvatar && form.data.remove_logo),
              };

        if (editingId) {
            form.transform(() => ({
                ...payload,
                _method: 'PATCH',
            }));
            form.post(update.url({ ...route, team: editingId }), {
                preserveScroll: true,
                onSuccess: closeForm,
            });
            return;
        }

        form.transform(() => payload);
        form.post(store.url(route), {
            preserveScroll: true,
            onSuccess: closeForm,
        });
    };

    const edit = (participant: SportTeamResource) => {
        setIsFormOpen(true);
        setEditingId(participant.id);
        setLogoPreview(null);
        setTeamPlayerInput('');
        const hasLinkedStudent = Boolean(participant.member_ids?.[0]);
        if (isIndividual) {
            setEntryMode(hasLinkedStudent ? 'account' : 'custom');
        }

        const divMatch = participant.name.match(/\s*\(([^)]+)\)$/);
        const extractedDiv = divMatch ? divMatch[1] : null;
        const cleanName = divMatch
            ? participant.name.replace(/\s*\(([^)]+)\)$/, '').trim()
            : participant.name;

        if (extractedDiv && divisions.includes(extractedDiv)) {
            setSelectedDivisionOption(extractedDiv);
        } else {
            setSelectedDivisionOption('none');
        }

        const memberIds = participant.member_ids ?? [];
        let customNames: string[] = participant.custom_member_names ?? [];
        if (participant.players && participant.players.length > 0) {
            customNames = participant.players
                .filter(
                    (p) =>
                        !p.is_account &&
                        !p.is_tbd &&
                        p.name.toUpperCase() !== 'TBD',
                )
                .map((p) => p.name);
        } else if (
            customNames.length === 0 &&
            participant.member_names &&
            participant.member_names.length > memberIds.length
        ) {
            customNames = participant.member_names
                .slice(memberIds.length)
                .filter((n) => n.toUpperCase() !== 'TBD');
        }

        if (isChessTeam && participant.players && participant.players.length > 0) {
            const seededLineup: RosterPlayer[] = participant.players
                .filter(
                    (p) => !p.is_tbd && p.name.toUpperCase() !== 'TBD',
                )
                .map((p, idx) => ({
                    key: p.is_account && p.id ? `account-${p.id}` : `custom-${idx}-${p.name}`,
                    id: p.is_account && p.id ? p.id : undefined,
                    name: p.name,
                    isAccount: Boolean(p.is_account && p.id),
                    studentNumber: p.student_number,
                }));
            setChessLineup(seededLineup);
        } else {
            setChessLineup([]);
        }

        form.setData({
            name: cleanName,
            competition_team_id: participant.competition_team_id ?? null,
            department: participant.department ?? '',
            student_id: memberIds[0] ? String(memberIds[0]) : '',
            student_ids: memberIds,
            player_names: customNames,
            logo: null,
            remove_logo: false,
        });
        form.clearErrors();
    };

    const [confirmRemoveTeam, setConfirmRemoveTeam] =
        useState<SportTeamResource | null>(null);
    const [confirmWithdrawTeam, setConfirmWithdrawTeam] =
        useState<SportTeamResource | null>(null);

    // Destructive roster actions are distinct from temporary form removal/selection.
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

    const displayedParticipants = useMemo(() => {
        if (!isIndividual || !activeDivision || activeDivision === 'all') {
            return participants;
        }
        return participants.filter((p) =>
            p.name.includes(`(${activeDivision})`),
        );
    }, [isIndividual, activeDivision, participants]);

    return (
        <div className="w-full">
            {!readOnly && (
                <Dialog open={isFormOpen} onOpenChange={handleFormOpenChange}>
                    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>
                                {editingId ? `Edit ${label}` : `Add ${label}`}
                            </DialogTitle>
                            <DialogDescription>
                                {editingId
                                    ? `Update this ${label.toLowerCase()}'s details.`
                                    : `Register a new ${label.toLowerCase()} for this tournament.`}
                            </DialogDescription>
                        </DialogHeader>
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

                                    {/* Weight Division / Category Selector */}
                                    {divisions.length > 0 && (
                                        <div className="grid gap-2">
                                            <Label htmlFor="individual-division">
                                                Weight Division / Category
                                            </Label>
                                            <Select
                                                value={selectedDivisionOption}
                                                onValueChange={(val) =>
                                                    setSelectedDivisionOption(val)
                                                }
                                            >
                                                <SelectTrigger
                                                    id="individual-division"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Select division or category..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="none">
                                                        <span className="text-muted-foreground">
                                                            None / Open Division
                                                        </span>
                                                    </SelectItem>
                                                    {divisions.map((div) => (
                                                        <SelectItem
                                                            key={div}
                                                            value={div}
                                                            disabled={lockedDisciplines.includes(div)}
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium">
                                                                    {div}
                                                                </span>
                                                                {activeDivision === div && (
                                                                    <span className="text-[11px] font-semibold text-primary">
                                                                        (Active Tab)
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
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
                                                    maxLength={255}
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
                                                    maxLength={255}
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
                                            {displayedLogo ? (
                                                <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-background/80 p-0.5 shadow-sm">
                                                    <img
                                                        src={displayedLogo}
                                                        alt="Photo Preview"
                                                        className="size-full rounded-lg object-contain"
                                                    />
                                                </div>
                                            ) : (
                                                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/30 text-muted-foreground">
                                                    <Upload className="size-4" />
                                                </div>
                                            )}
                                            {declaredAvatar && <p className="text-xs text-muted-foreground">Edit this avatar in Declared Teams.</p>}
                                            <div hidden={!!declaredAvatar} className="flex flex-1 flex-col gap-1">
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
                                                maxLength={255}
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
                                            {displayedLogo ? (
                                                <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-background/80 p-0.5 shadow-sm">
                                                    <img
                                                        src={displayedLogo}
                                                        alt="Logo Preview"
                                                        className="size-full rounded-lg object-contain"
                                                    />
                                                </div>
                                            ) : (
                                                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/30 text-muted-foreground">
                                                    <Upload className="size-4" />
                                                </div>
                                            )}
                                            {declaredAvatar && <p className="text-xs text-muted-foreground">Edit this avatar in Declared Teams.</p>}
                                            <div hidden={!!declaredAvatar} className="flex flex-1 flex-col gap-1">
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
                                                    {rosterPlayers.length} confirmed / {templateLimits.max_players} max
                                                    {templateLimits.min_players > rosterPlayers.length && (
                                                        <span className="font-normal text-muted-foreground ml-1">
                                                            ({templateLimits.min_players - rosterPlayers.length} TBD slots active)
                                                        </span>
                                                    )}
                                                </span>
                                            )}
                                        </div>

                                        {templateLimits && (
                                            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className={cn(
                                                        'h-full rounded-full transition-all',
                                                        rosterPlayers.length >=
                                                            templateLimits.min_players
                                                            ? 'bg-primary'
                                                            : 'bg-amber-500',
                                                    )}
                                                    style={{
                                                        width: `${Math.min(
                                                            100,
                                                            (rosterPlayers.length /
                                                                templateLimits.max_players) *
                                                                100,
                                                        )}%`,
                                                    }}
                                                />
                                            </div>
                                        )}

                                        {/* Roster Players and TBD Slots preview */}
                                        <div className="divide-y overflow-hidden rounded-xl border border-border/70 bg-muted/20">
                                            {rosterPlayers.map((player, index) => (
                                                <div
                                                    key={player.key}
                                                    className="flex items-center gap-2 px-3 py-2"
                                                >
                                                    {isChessTeam ? (
                                                        <Badge
                                                            variant="outline"
                                                            className="shrink-0 bg-background px-1.5 py-0 text-[10px] font-bold"
                                                        >
                                                            Board {index + 1}
                                                        </Badge>
                                                    ) : (
                                                        <span className="w-5 text-center text-xs font-bold text-muted-foreground">
                                                            {index + 1}
                                                        </span>
                                                    )}
                                                    {player.isAccount ? (
                                                        <UserCheck className="size-3 shrink-0 text-primary" />
                                                    ) : (
                                                        <User className="size-3 shrink-0 text-muted-foreground" />
                                                    )}
                                                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                                        {player.name}
                                                    </span>
                                                    {player.isAccount && (
                                                        <Badge variant="secondary" className="text-[10px]">
                                                            Student account
                                                        </Badge>
                                                    )}
                                                    {isChessTeam && rosterPlayers.length > 1 && (
                                                        <div className="flex items-center gap-0.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => moveChessPlayer(index, -1)}
                                                                disabled={index === 0 || form.processing}
                                                                className="cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                                                                title="Move up board order"
                                                                aria-label={`Move ${player.name} up`}
                                                            >
                                                                <ChevronUp className="size-3.5" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => moveChessPlayer(index, 1)}
                                                                disabled={index === rosterPlayers.length - 1 || form.processing}
                                                                className="cursor-pointer rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                                                                title="Move down board order"
                                                                aria-label={`Move ${player.name} down`}
                                                            >
                                                                <ChevronDown className="size-3.5" />
                                                            </button>
                                                        </div>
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
                                                </div>
                                            ))}

                                            {/* Render remaining TBD slots if below min_players */}
                                            {templateLimits &&
                                                Array.from({
                                                    length: Math.max(
                                                        0,
                                                        templateLimits.min_players -
                                                            rosterPlayers.length,
                                                    ),
                                                }).map((_, i) => {
                                                    const slotNum =
                                                        rosterPlayers.length +
                                                        i +
                                                        1;
                                                    return (
                                                        <div
                                                            key={`tbd-slot-${slotNum}`}
                                                            className="flex items-center gap-2 px-3 py-2 bg-muted/5 opacity-70"
                                                        >
                                                            {isChessTeam ? (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="shrink-0 border-dashed px-1.5 py-0 text-[10px] font-bold text-muted-foreground"
                                                                >
                                                                    Board {slotNum}
                                                                </Badge>
                                                            ) : (
                                                                <span className="w-5 text-center text-xs font-mono font-bold text-muted-foreground/60">
                                                                    {slotNum}
                                                                </span>
                                                            )}
                                                            <span className="text-xs font-black text-muted-foreground/50 w-3 text-center">
                                                                ?
                                                            </span>
                                                            <span className="min-w-0 flex-1 truncate font-mono text-xs font-semibold text-muted-foreground tracking-wide">
                                                                TBD
                                                            </span>
                                                            <Badge
                                                                variant="outline"
                                                                className="border-dashed border-border/80 text-[9px] text-muted-foreground/70"
                                                            >
                                                                Replaces on add
                                                            </Badge>
                                                        </div>
                                                    );
                                                })}
                                        </div>

                                        {/* Type Name Directly Input */}
                                        <div className="space-y-1.5">
                                            <div className="flex gap-2">
                                                <Input
                                                    value={teamPlayerInput}
                                                    maxLength={255}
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
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={closeForm}
                                >
                                    Cancel
                                </Button>
                            </div>
                        </form>
                    </DialogContent>
                </Dialog>
            )}

            <div className="min-w-0 flex-1 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="font-semibold text-base">
                            {isIndividual ? 'Individuals' : 'Teams'} (
                            {displayedParticipants.length}
                            {isIndividual &&
                                activeDivision !== 'all' &&
                                ` in ${activeDivision}`}
                            )
                        </h3>
                        {isIndividual &&
                            activeDivision !== 'all' &&
                            onSelectDivision && (
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Filtered by discipline:{' '}
                                    <span className="font-semibold text-foreground">
                                        {activeDivision}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => onSelectDivision('all')}
                                        className="ml-2 cursor-pointer font-medium text-primary hover:underline"
                                    >
                                        Show all ({participants.length})
                                    </button>
                                </p>
                            )}
                    </div>

                    <div className="flex items-center gap-2">
                        {isActiveDivisionLocked && (
                            <Badge variant="outline" className="gap-1">
                                <Lock className="size-3" />
                                Roster locked
                            </Badge>
                        )}
                        {!readOnly && !isActiveDivisionLocked && (
                            <Button type="button" size="sm" onClick={openAdd}>
                                <Plus className="size-4" />
                                Add {label}
                            </Button>
                        )}
                        {isIndividual && activeDivision !== 'all' && (
                            <Badge
                                variant="outline"
                                className="border-primary/40 bg-primary/10 text-primary font-semibold text-xs"
                            >
                                {activeDivision}
                            </Badge>
                        )}
                        <Badge variant="secondary" className="shrink-0 capitalize">
                            {format}
                        </Badge>
                    </div>
                </div>

                {displayedParticipants.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                            {isIndividual ? (
                                <UserRound className="size-10 text-muted-foreground/40" />
                            ) : (
                                <Users className="size-10 text-muted-foreground/40" />
                            )}
                            <div>
                                <p className="font-semibold">
                                    No {label.toLowerCase()}s found
                                    {isIndividual && activeDivision !== 'all' && ` for ${activeDivision}`}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    {isIndividual && activeDivision !== 'all' ? (
                                        <>
                                            No participants added in this division yet.{' '}
                                            {onSelectDivision && (
                                                <button
                                                    type="button"
                                                    onClick={() => onSelectDivision('all')}
                                                    className="cursor-pointer text-primary hover:underline"
                                                >
                                                    View all divisions
                                                </button>
                                            )}
                                        </>
                                    ) : (
                                        'Add at least two to generate tournament fixtures.'
                                    )}
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                ) : activeDivision === 'all' && divisions.length > 0 ? (
                    <div className="space-y-6">
                        {divisions.map((div) => {
                            const divParticipants = participants.filter((p) =>
                                p.name.includes(`(${div})`),
                            );
                            if (divParticipants.length === 0) return null;

                            return (
                                <div key={div} className="space-y-2.5">
                                    <div className="flex items-center justify-between border-b border-border/60 pb-2">
                                        <div className="flex items-center gap-2">
                                            <Badge
                                                variant="outline"
                                                className="border-primary/40 bg-primary/10 text-primary font-bold text-xs px-2 py-0.5"
                                            >
                                                {div}
                                            </Badge>
                                            <span className="text-xs text-muted-foreground font-medium">
                                                {divParticipants.length}{' '}
                                                {divParticipants.length === 1
                                                    ? label.toLowerCase()
                                                    : `${label.toLowerCase()}s`}
                                            </span>
                                        </div>
                                        {onSelectDivision && (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="h-6 text-xs text-primary hover:text-primary gap-1"
                                                onClick={() => onSelectDivision(div)}
                                            >
                                                Filter to {div} &rarr;
                                            </Button>
                                        )}
                                    </div>
                                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                        {divParticipants.map((participant) => (
                                            <TeamRosterCard
                                                key={participant.id}
                                                team={participant}
                                                actions={
                                                    !readOnly ? (
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="shrink-0"
                                                                    aria-label={`Actions for ${participant.name}`}
                                                                >
                                                                    <MoreHorizontal className="size-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                {!isTeamLocked(participant) && (
                                                                <DropdownMenuItem
                                                                    onClick={() => edit(participant)}
                                                                >
                                                                    <Pencil className="size-4" />
                                                                    Edit {label.toLowerCase()}
                                                                </DropdownMenuItem>
                                                                )}
                                                                {participant.qualification_status !== 'disqualified' && (
                                                                    <DropdownMenuItem
                                                                        onClick={() => setConfirmWithdrawTeam(participant)}
                                                                    >
                                                                        <UserX className="size-4 text-orange-500" />
                                                                        Withdraw / disqualify
                                                                    </DropdownMenuItem>
                                                                )}
                                                                {!isTeamLocked(participant) && (
                                                                <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    variant="destructive"
                                                                    onClick={() => setConfirmRemoveTeam(participant)}
                                                                >
                                                                    <Trash2 className="size-4" />
                                                                    Remove {label.toLowerCase()}
                                                                </DropdownMenuItem>
                                                                </>
                                                                )}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    ) : null
                                                }
                                            />
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {displayedParticipants.map((participant) => (
                            <TeamRosterCard
                                key={participant.id}
                                team={participant}
                                actions={
                                    !readOnly ? (
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="shrink-0"
                                                    aria-label={`Actions for ${participant.name}`}
                                                >
                                                    <MoreHorizontal className="size-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                {!isTeamLocked(participant) && (
                                                <DropdownMenuItem
                                                    onClick={() =>
                                                        edit(participant)
                                                    }
                                                >
                                                    <Pencil className="size-4" />
                                                    Edit {label.toLowerCase()}
                                                </DropdownMenuItem>
                                                )}
                                                {participant.qualification_status !==
                                                    'disqualified' && (
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            setConfirmWithdrawTeam(
                                                                participant,
                                                            )
                                                        }
                                                    >
                                                        <UserX className="size-4 text-orange-500" />
                                                        Withdraw / disqualify
                                                    </DropdownMenuItem>
                                                )}
                                                {!isTeamLocked(participant) && (
                                                <>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem
                                                    variant="destructive"
                                                    onClick={() =>
                                                        setConfirmRemoveTeam(
                                                            participant,
                                                        )
                                                    }
                                                >
                                                    <Trash2 className="size-4" />
                                                    Remove {label.toLowerCase()}
                                                </DropdownMenuItem>
                                                </>
                                                )}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    ) : null
                                }
                            />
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
                                maxLength={255}
                                onChange={(e) => setNewTeamName(e.target.value)}
                                placeholder="e.g. CCS Phoenix, Blue Knights, Red Warriors"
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
                                        maxLength={50}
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
