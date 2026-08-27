import { router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Trash2, UserRound, Users } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';

import {
    destroy,
    store,
    update,
} from '@/actions/App/Http/Controllers/Organization/SportTeamController';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
    const form = useForm({
        name: '',
        department: '',
        student_id: '',
        student_ids: [] as number[],
    });
    const route = { event: eventId, sportEvent: sportEventId };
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
              };

        form.transform(() => payload);

        if (editingId) {
            form.patch(update.url({ ...route, team: editingId }), {
                preserveScroll: true,
                onSuccess: reset,
            });
            return;
        }

        form.post(store.url(route), {
            preserveScroll: true,
            onSuccess: reset,
        });
    };

    const edit = (participant: SportTeamResource) => {
        setEditingId(participant.id);
        form.setData({
            name: participant.name,
            department: participant.department ?? '',
            student_id: participant.member_ids?.[0]
                ? String(participant.member_ids[0])
                : '',
            student_ids: participant.member_ids ?? [],
        });
        form.clearErrors();
    };

    const remove = (participant: SportTeamResource) => {
        if (!confirm(`Remove ${participant.name} from this tournament?`)) {
            return;
        }

        router.delete(destroy.url({ ...route, team: participant.id }), {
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
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold">
                                            {participant.name}
                                        </p>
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
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() =>
                                                    remove(participant)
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
        </div>
    );
}
