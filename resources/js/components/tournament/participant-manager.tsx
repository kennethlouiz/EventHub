import { router, useForm } from '@inertiajs/react';
import { AlertTriangle, Pencil, Plus, Trash2, Upload, UserRound, Users, UserX } from 'lucide-react';
import { useState } from 'react';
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
}: ParticipantManagerProps) {
    const isIndividual = format === 'individual';
    const label = isIndividual ? 'Individual' : 'Team';
    const [editingId, setEditingId] = useState<number | null>(null);
    const [studentSearch, setStudentSearch] = useState('');
    const [logoPreview, setLogoPreview] = useState<string | null>(null);

    const form = useForm({
        name: '',
        department: '',
        student_id: '',
        student_ids: [] as number[],
        logo: null as File | null,
        remove_logo: false,
    });
    const route = { event: eventId, sportEvent: sportEventId };

    const editingParticipant = participants.find((p) => p.id === editingId);
    const currentTeamLogo = editingParticipant?.logo_url;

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
        setLogoPreview(null);
        form.reset();
        form.clearErrors();
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const payload = isIndividual
            ? { student_id: Number(form.data.student_id) }
            : {
                  name: form.data.name,
                  department: showDepartmentField
                      ? form.data.department || null
                      : null,
                  student_ids: form.data.student_ids,
                  logo: form.data.logo,
                  remove_logo: form.data.remove_logo ? (1 as any) : (0 as any),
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
        form.setData({
            name: participant.name,
            department: participant.department ?? '',
            student_id: participant.member_ids?.[0]
                ? String(participant.member_ids[0])
                : '',
            student_ids: participant.member_ids ?? [],
            logo: null,
            remove_logo: false,
        });
        form.clearErrors();
    };

    const [confirmRemoveTeam, setConfirmRemoveTeam] = useState<SportTeamResource | null>(null);
    const [confirmWithdrawTeam, setConfirmWithdrawTeam] = useState<SportTeamResource | null>(null);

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
        router.post(withdraw.url({ ...route, team: participant.id }), {}, {
            preserveScroll: true,
        });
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
                                <div className="grid gap-2">
                                    <Label htmlFor="participant-student">
                                        Registered student
                                    </Label>
                                    <Input
                                        value={studentSearch}
                                        onChange={(event) =>
                                            setStudentSearch(event.target.value)
                                        }
                                        placeholder="Search name, student number, or department"
                                        aria-label="Search registered students"
                                    />
                                    <Select
                                        value={form.data.student_id}
                                        onValueChange={(value) =>
                                            form.setData('student_id', value)
                                        }
                                    >
                                        <SelectTrigger
                                            id="participant-student"
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Select a registered student" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {visibleStudents.map((student) => {
                                                const isCurrent =
                                                    participants.find(
                                                        (item) =>
                                                            item.id ===
                                                            editingId,
                                                    )?.member_ids?.[0] ===
                                                    student.id;

                                                return (
                                                    <SelectItem
                                                        key={student.id}
                                                        value={String(
                                                            student.id,
                                                        )}
                                                        disabled={
                                                            student.is_assigned &&
                                                            !isCurrent
                                                        }
                                                    >
                                                        {student.name}
                                                        {student.student_number
                                                            ? ` · ${student.student_number}`
                                                            : ''}
                                                    </SelectItem>
                                                );
                                            })}
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={form.errors.student_id}
                                    />
                                    {registeredStudents.length === 0 && (
                                        <p className="text-sm text-muted-foreground">
                                            No registered students are available
                                            for this event.
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="participant-name">
                                            Team name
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
                                            placeholder="e.g. CCS Blue Eagles"
                                        />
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
                                                <div className="relative size-12 rounded-xl overflow-hidden border border-border/80 bg-background/80 p-0.5 shadow-sm shrink-0">
                                                    <img
                                                        src={logoPreview || currentTeamLogo!}
                                                        alt="Logo Preview"
                                                        className="size-full object-contain rounded-lg"
                                                    />
                                                </div>
                                            ) : (
                                                <div className="flex size-12 items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/30 text-muted-foreground shrink-0">
                                                    <Upload className="size-4" />
                                                </div>
                                            )}
                                            <div className="flex flex-col gap-1 flex-1">
                                                <Input
                                                    id="participant-logo"
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (file) {
                                                            form.setData('logo', file);
                                                            form.setData('remove_logo', false);
                                                            setLogoPreview(URL.createObjectURL(file));
                                                        }
                                                    }}
                                                    className="text-xs"
                                                />
                                                {(logoPreview || currentTeamLogo) && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-5 w-fit text-[10px] text-destructive hover:text-destructive hover:bg-destructive/10 px-1.5"
                                                        onClick={() => {
                                                            form.setData('logo', null);
                                                            form.setData('remove_logo', true);
                                                            setLogoPreview(null);
                                                        }}
                                                    >
                                                        Remove logo
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                        <InputError message={form.errors.logo} />
                                    </div>

                                    {showDepartmentField && (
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
                                                message={form.errors.department}
                                            />
                                        </div>
                                    )}

                                    <div className="grid gap-2">
                                        <Label>Team players</Label>
                                        <Input
                                            value={studentSearch}
                                            onChange={(event) =>
                                                setStudentSearch(
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="Search registered students"
                                            aria-label="Search team players"
                                        />
                                        <div className="max-h-52 space-y-2 overflow-y-auto rounded-md border p-3">
                                            {visibleStudents.map((student) => {
                                                const isCurrentTeamMember =
                                                    participants
                                                        .find(
                                                            (item) =>
                                                                item.id ===
                                                                editingId,
                                                        )
                                                        ?.member_ids?.includes(
                                                            student.id,
                                                        ) ?? false;
                                                const isSelected =
                                                    form.data.student_ids.includes(
                                                        student.id,
                                                    );

                                                return (
                                                    <label
                                                        key={student.id}
                                                        className="flex items-center gap-2 text-sm"
                                                    >
                                                        <Checkbox
                                                            checked={isSelected}
                                                            disabled={
                                                                (student.is_assigned &&
                                                                    !isCurrentTeamMember) ||
                                                                form.processing
                                                            }
                                                            onCheckedChange={(
                                                                checked,
                                                            ) => {
                                                                form.setData(
                                                                    'student_ids',
                                                                    checked
                                                                        ? [
                                                                              ...form
                                                                                  .data
                                                                                  .student_ids,
                                                                              student.id,
                                                                          ]
                                                                        : form.data.student_ids.filter(
                                                                              (
                                                                                  id,
                                                                              ) =>
                                                                                  id !==
                                                                                  student.id,
                                                                          ),
                                                                );
                                                            }}
                                                        />
                                                        <span>
                                                            {student.name}
                                                            {student.student_number
                                                                ? ` · ${student.student_number}`
                                                                : ''}
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                            {visibleStudents.length === 0 && (
                                                <p className="text-sm text-muted-foreground">
                                                    No registered students match
                                                    your search.
                                                </p>
                                            )}
                                        </div>
                                        <InputError
                                            message={form.errors.student_ids}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            A student can only belong to one
                                            team in this sport.
                                        </p>
                                    </div>
                                </>
                            )}

                            <div className="flex gap-2">
                                <Button
                                    type="submit"
                                    disabled={
                                        form.processing ||
                                        (isIndividual
                                            ? !form.data.student_id
                                            : !form.data.name.trim())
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
                                    <div className="flex items-start gap-3 min-w-0">
                                        {participant.logo_url && (
                                            <div className="relative size-10 rounded-xl overflow-hidden border border-border/80 bg-background p-0.5 shadow-sm shrink-0 mt-0.5">
                                                <img
                                                    src={participant.logo_url}
                                                    alt={participant.name}
                                                    className="size-full object-contain rounded-lg"
                                                />
                                            </div>
                                        )}
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p className="truncate font-semibold">
                                                    {participant.name}
                                                </p>
                                                {participant.qualification_state === 'disqualified' && (
                                                    <Badge variant="destructive" className="text-[10px] uppercase font-bold py-0 h-4 shrink-0">
                                                        Withdrawn
                                                    </Badge>
                                                )}
                                            </div>
                                            {participant.department && (
                                                <p className="text-sm text-muted-foreground">
                                                    {participant.department}
                                                </p>
                                            )}
                                            {!isIndividual &&
                                                participant.member_names &&
                                                participant.member_names.length >
                                                    0 && (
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
                                             {participant.qualification_state !== 'disqualified' && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => setConfirmWithdrawTeam(participant)}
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
                                                onClick={() => setConfirmRemoveTeam(participant)}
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
            <Dialog open={Boolean(confirmRemoveTeam)} onOpenChange={(open) => !open && setConfirmRemoveTeam(null)}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-2">
                            <AlertTriangle className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">Remove {label}?</DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Are you sure you want to remove{' '}
                            <span className="font-semibold text-foreground">{confirmRemoveTeam?.name}</span> from this tournament?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-center gap-2 mt-4">
                        <Button variant="outline" onClick={() => setConfirmRemoveTeam(null)} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmRemove} className="rounded-xl">
                            Remove {label}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal: Confirm Withdraw Participant */}
            <Dialog open={Boolean(confirmWithdrawTeam)} onOpenChange={(open) => !open && setConfirmWithdrawTeam(null)}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-orange-500/10 text-orange-500 mb-2">
                            <UserX className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center text-lg">Withdraw / Disqualify {label}?</DialogTitle>
                        <DialogDescription className="text-center text-sm">
                            Mark{' '}
                            <span className="font-semibold text-foreground">{confirmWithdrawTeam?.name}</span> as Disqualified/Withdrawn? All remaining scheduled matches will be auto-forfeited.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-center gap-2 mt-4">
                        <Button variant="outline" onClick={() => setConfirmWithdrawTeam(null)} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button onClick={handleConfirmWithdraw} className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl gap-2">
                            <UserX className="h-4 w-4" /> Withdraw {label}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
