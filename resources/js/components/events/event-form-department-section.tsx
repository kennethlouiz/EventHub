import { Check, Globe, Info, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { EventFormData } from '@/lib/event-form-sections';

interface ProgramOption {
    code: string;
    name: string;
}

interface DepartmentOption {
    code: string;
    label: string;
    programs?: ProgramOption[];
}

interface EventFormDepartmentSectionProps {
    data: EventFormData;
    setData: (
        key: keyof EventFormData,
        value: EventFormData[keyof EventFormData],
    ) => void;
    setDataMany?: (patch: Partial<EventFormData>) => void;
    errors: Partial<Record<keyof EventFormData, string>>;
    departments: DepartmentOption[];
    isCreate?: boolean;
}

function FieldError({ message }: { message?: string }) {
    if (!message) {
        return null;
    }

    return <p className="text-xs font-medium text-destructive">{message}</p>;
}

export function EventFormDepartmentSection({
    data,
    setData,
    setDataMany,
    errors,
    departments,
    isCreate = false,
}: EventFormDepartmentSectionProps) {
    const isExclusive = data.restrict_departments;
    const selectedDepartments = data.allowed_departments || [];
    const selectedPrograms = data.allowed_programs || [];
    const [hasSelectedExclusivity, setHasSelectedExclusivity] = useState(
        () => !isCreate || data.restrict_departments,
    );

    const isOpenSelected = hasSelectedExclusivity && !isExclusive;
    const isExclusiveSelected = hasSelectedExclusivity && isExclusive;

    const handleExclusivityToggle = (exclusive: boolean) => {
        setHasSelectedExclusivity(true);
        if (setDataMany) {
            setDataMany({
                restrict_departments: exclusive,
                ...(exclusive
                    ? {
                          fee_exempted_departments: [],
                          fee_exempted_programs: [],
                      }
                    : {
                          allowed_departments: [],
                          allowed_programs: [],
                      }),
            });
        } else {
            setData('restrict_departments', exclusive);
            if (!exclusive) {
                setData('allowed_departments', []);
                setData('allowed_programs', []);
            } else {
                setData('fee_exempted_departments', []);
                setData('fee_exempted_programs', []);
            }
        }
    };

    const toggleDepartment = (
        department: DepartmentOption,
        checked: boolean,
    ) => {
        const nextDepts = checked
            ? Array.from(new Set([...selectedDepartments, department.code]))
            : selectedDepartments.filter((d) => d !== department.code);

        setData('allowed_departments', nextDepts);

        // If untoggling department, also remove any of its restricted programs
        if (!checked && department.programs) {
            const deptProgramCodes = new Set(
                department.programs.map((p) => p.code),
            );
            const nextPrograms = selectedPrograms.filter(
                (p) => !deptProgramCodes.has(p),
            );
            setData('allowed_programs', nextPrograms);
        }
    };

    const selectAllDepartments = () => {
        setData(
            'allowed_departments',
            departments.map((d) => d.code),
        );
    };

    const clearAllDepartments = () => {
        setData('allowed_departments', []);
        setData('allowed_programs', []);
    };

    const setDepartmentProgramMode = (
        department: DepartmentOption,
        mode: 'all' | 'specific',
    ) => {
        if (!department.programs) return;
        const deptProgramCodes = new Set(
            department.programs.map((p) => p.code),
        );

        if (mode === 'all') {
            // Clearing program restrictions for this department means all its programs are allowed
            const nextPrograms = selectedPrograms.filter(
                (p) => !deptProgramCodes.has(p),
            );
            setData('allowed_programs', nextPrograms);
        } else {
            // Default to selecting all programs initially for specific mode so organizer can uncheck
            const nextPrograms = Array.from(
                new Set([
                    ...selectedPrograms,
                    ...department.programs.map((p) => p.code),
                ]),
            );
            setData('allowed_programs', nextPrograms);
        }
    };

    const toggleProgram = (programCode: string, checked: boolean) => {
        const next = checked
            ? Array.from(new Set([...selectedPrograms, programCode]))
            : selectedPrograms.filter((code) => code !== programCode);

        setData('allowed_programs', next);
    };

    const selectAllProgramsForDept = (department: DepartmentOption) => {
        if (!department.programs) return;
        const next = Array.from(
            new Set([
                ...selectedPrograms,
                ...department.programs.map((p) => p.code),
            ]),
        );
        setData('allowed_programs', next);
    };

    const clearAllProgramsForDept = (department: DepartmentOption) => {
        if (!department.programs) return;
        const deptProgramCodes = new Set(
            department.programs.map((p) => p.code),
        );
        const next = selectedPrograms.filter((p) => !deptProgramCodes.has(p));
        setData('allowed_programs', next);
    };

    // Build audience summary for preview
    const audienceSummary = useMemo(() => {
        if (!isExclusive) {
            return {
                title: 'Open to All Students',
                description:
                    'All enrolled CSPC students from any department or academic program can view and register.',
                badges: ['All Departments', 'All Academic Programs'],
            };
        }

        if (selectedDepartments.length === 0) {
            return {
                title: 'No Audience Selected',
                description:
                    'Please select at least one department below to define who can register.',
                badges: [],
            };
        }

        const badges: string[] = [];
        for (const deptCode of selectedDepartments) {
            const dept = departments.find((d) => d.code === deptCode);
            if (!dept) continue;

            const deptPrograms = dept.programs || [];
            const deptSelectedPrograms = selectedPrograms.filter((pCode) =>
                deptPrograms.some((p) => p.code === pCode),
            );

            if (
                deptSelectedPrograms.length === 0 ||
                deptSelectedPrograms.length === deptPrograms.length
            ) {
                badges.push(`${dept.code} (All programs)`);
            } else {
                badges.push(
                    `${dept.code} (${deptSelectedPrograms.join(', ')})`,
                );
            }
        }

        return {
            title: 'Restricted / Exclusive Audience',
            description:
                'Only students belonging to the selected departments and programs will be permitted to register. Ineligible students will see the event marked as Exclusive.',
            badges,
        };
    }, [isExclusive, selectedDepartments, selectedPrograms, departments]);

    return (
        <div className="space-y-5 rounded-xl border border-border/80 bg-card p-5 shadow-xs">
            <div className="space-y-1">
                <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                    <h3 className="text-base font-semibold text-foreground">
                        Event Exclusivity & Target Audience
                    </h3>
                </div>
                <p className="text-xs text-muted-foreground">
                    Control which students can participate and register for this
                    event based on college and academic program.
                </p>
            </div>

            {/* Step 1: Master Exclusivity Toggle Cards */}
            <div className="grid gap-3 sm:grid-cols-2">
                <button
                    type="button"
                    onClick={() => handleExclusivityToggle(false)}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 text-left transition-all ${
                        isOpenSelected
                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                            : 'border-border bg-muted/20 hover:border-border/80 hover:bg-muted/40'
                    }`}
                >
                    <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                            isOpenSelected
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted text-muted-foreground'
                        }`}
                    >
                        <Globe className="h-4 w-4" />
                    </div>
                    <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">
                                Open to All Students
                            </span>
                            {isOpenSelected && (
                                <Badge
                                    variant="secondary"
                                    className="h-5 text-[10px] font-semibold"
                                >
                                    Selected
                                </Badge>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Campus-wide event. All enrolled CSPC students from
                            any department can register.
                        </p>
                    </div>
                </button>

                <button
                    type="button"
                    onClick={() => handleExclusivityToggle(true)}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 text-left transition-all ${
                        isExclusiveSelected
                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                            : 'border-border bg-muted/20 hover:border-border/80 hover:bg-muted/40'
                    }`}
                >
                    <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                            isExclusiveSelected
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted text-muted-foreground'
                        }`}
                    >
                        <ShieldAlert className="h-4 w-4" />
                    </div>
                    <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">
                                Exclusive Event
                            </span>
                            {isExclusiveSelected && (
                                <Badge
                                    variant="secondary"
                                    className="h-5 text-[10px] font-semibold"
                                >
                                    Selected
                                </Badge>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Restrict registration to specific colleges,
                            departments, and academic programs.
                        </p>
                    </div>
                </button>
            </div>

            {/* Step 2 & 3: Department and Program Drilldown */}
            {isExclusive && (
                <div className="animate-in space-y-4 rounded-lg border border-border/60 bg-muted/20 p-4 duration-200 fade-in-50">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                        <div className="space-y-0.5">
                            <Label className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                                Step 2: Select Eligible Departments & Programs
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                {selectedDepartments.length} of{' '}
                                {departments.length} department(s) selected
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={selectAllDepartments}
                                className="h-7 px-2.5 text-xs"
                            >
                                Select All
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={clearAllDepartments}
                                className="h-7 px-2.5 text-xs text-muted-foreground"
                            >
                                Clear
                            </Button>
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        {departments.map((department) => {
                            const isDeptChecked = selectedDepartments.includes(
                                department.code,
                            );
                            const deptPrograms = department.programs || [];
                            const deptSelectedPrograms =
                                selectedPrograms.filter((code) =>
                                    deptPrograms.some((p) => p.code === code),
                                );

                            const isSpecificMode =
                                isDeptChecked &&
                                deptSelectedPrograms.length > 0;

                            return (
                                <div
                                    key={department.code}
                                    className={`rounded-lg border transition-all ${
                                        isDeptChecked
                                            ? 'border-primary/50 bg-background shadow-xs ring-1 ring-primary/20'
                                            : 'border-border/60 bg-muted/10 hover:border-border hover:bg-muted/20'
                                    }`}
                                >
                                    <div className="p-3">
                                        <label className="flex cursor-pointer items-start gap-3 select-none">
                                            <Checkbox
                                                checked={isDeptChecked}
                                                onCheckedChange={(checked) =>
                                                    toggleDepartment(
                                                        department,
                                                        checked === true,
                                                    )
                                                }
                                                className="mt-0.5"
                                            />
                                            <div className="min-w-0 flex-1 space-y-0.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-semibold text-foreground">
                                                        {department.code}
                                                    </span>
                                                    {isDeptChecked && (
                                                        <Badge
                                                            variant="secondary"
                                                            className="h-4.5 px-1.5 text-[10px] font-normal"
                                                        >
                                                            {isSpecificMode
                                                                ? `${deptSelectedPrograms.length} of ${deptPrograms.length} programs`
                                                                : 'All programs'}
                                                        </Badge>
                                                    )}
                                                </div>
                                                <p className="line-clamp-2 text-xs text-muted-foreground">
                                                    {department.label}
                                                </p>
                                            </div>
                                        </label>
                                    </div>

                                    {/* Program drill-down when department is selected */}
                                    {isDeptChecked &&
                                        deptPrograms.length > 0 && (
                                            <div className="space-y-2.5 rounded-b-lg border-t border-border/50 bg-muted/20 p-3 pt-2.5">
                                                <div className="flex items-center justify-between text-[11px]">
                                                    <span className="font-semibold tracking-wider text-muted-foreground uppercase">
                                                        Program Filter
                                                    </span>
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setDepartmentProgramMode(
                                                                    department,
                                                                    'all',
                                                                )
                                                            }
                                                            className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                                                                !isSpecificMode
                                                                    ? 'bg-primary text-primary-foreground'
                                                                    : 'text-muted-foreground hover:bg-muted'
                                                            }`}
                                                        >
                                                            All Programs
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setDepartmentProgramMode(
                                                                    department,
                                                                    'specific',
                                                                )
                                                            }
                                                            className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                                                                isSpecificMode
                                                                    ? 'bg-primary text-primary-foreground'
                                                                    : 'text-muted-foreground hover:bg-muted'
                                                            }`}
                                                        >
                                                            Specific Only
                                                        </button>
                                                    </div>
                                                </div>

                                                {isSpecificMode && (
                                                    <div className="space-y-1.5 rounded-md border border-border/60 bg-background/80 p-2 text-xs">
                                                        <div className="mb-1 flex items-center justify-between border-b border-border/40 pb-1 text-[10px] text-muted-foreground">
                                                            <span>
                                                                Select eligible
                                                                courses:
                                                            </span>
                                                            <div className="flex gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        selectAllProgramsForDept(
                                                                            department,
                                                                        )
                                                                    }
                                                                    className="underline hover:text-primary"
                                                                >
                                                                    All
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        clearAllProgramsForDept(
                                                                            department,
                                                                        )
                                                                    }
                                                                    className="underline hover:text-destructive"
                                                                >
                                                                    None
                                                                </button>
                                                            </div>
                                                        </div>
                                                        <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                                                            {deptPrograms.map(
                                                                (prog) => {
                                                                    const isProgChecked =
                                                                        selectedPrograms.includes(
                                                                            prog.code,
                                                                        );
                                                                    return (
                                                                        <label
                                                                            key={
                                                                                prog.code
                                                                            }
                                                                            className="flex cursor-pointer items-start gap-2 rounded px-1.5 py-1 transition-colors hover:bg-accent/50"
                                                                        >
                                                                            <Checkbox
                                                                                checked={
                                                                                    isProgChecked
                                                                                }
                                                                                onCheckedChange={(
                                                                                    checked,
                                                                                ) =>
                                                                                    toggleProgram(
                                                                                        prog.code,
                                                                                        checked ===
                                                                                            true,
                                                                                    )
                                                                                }
                                                                                className="mt-0.5 h-3.5 w-3.5"
                                                                            />
                                                                            <div className="min-w-0 flex-1 leading-tight">
                                                                                <span className="font-semibold text-foreground">
                                                                                    {
                                                                                        prog.code
                                                                                    }
                                                                                </span>
                                                                                <span className="ml-1.5 text-[11px] text-muted-foreground">
                                                                                    —{' '}
                                                                                    {
                                                                                        prog.name
                                                                                    }
                                                                                </span>
                                                                            </div>
                                                                        </label>
                                                                    );
                                                                },
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                </div>
                            );
                        })}
                    </div>

                    <FieldError message={errors.allowed_departments} />
                    <FieldError message={errors.allowed_programs} />
                </div>
            )}

            {/* Audience Summary Box (shown once an option is selected) */}
            {hasSelectedExclusivity && (
            <div
                className={`flex items-start gap-3 rounded-lg border p-3.5 text-xs ${
                    isExclusive && selectedDepartments.length === 0
                        ? 'border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                        : 'border-border/60 bg-muted/30 text-muted-foreground'
                }`}
            >
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                            {audienceSummary.title}
                        </span>
                    </div>
                    <p className="leading-relaxed">
                        {audienceSummary.description}
                    </p>
                    {audienceSummary.badges.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {audienceSummary.badges.map((badgeText) => (
                                <Badge
                                    key={badgeText}
                                    variant="outline"
                                    className="border-primary/30 bg-background/80 text-[11px] font-medium text-foreground"
                                >
                                    <Check className="mr-1 h-3 w-3 text-primary" />
                                    {badgeText}
                                </Badge>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            )}
        </div>
    );
}
