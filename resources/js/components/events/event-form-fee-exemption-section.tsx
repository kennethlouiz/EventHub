import { Check, ChevronDown, ChevronUp, Gift, Info } from 'lucide-react';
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

interface EventFormFeeExemptionSectionProps {
    data: EventFormData;
    setData: (
        key: keyof EventFormData,
        value: EventFormData[keyof EventFormData],
    ) => void;
    errors: Partial<Record<keyof EventFormData, string>>;
    departments: DepartmentOption[];
    disabled?: boolean;
}

export function EventFormFeeExemptionSection({
    data,
    setData,
    errors,
    departments,
    disabled = false,
}: EventFormFeeExemptionSectionProps) {
    const selectedDepartments = data.fee_exempted_departments || [];
    const selectedPrograms = data.fee_exempted_programs || [];
    const [expandedDepts, setExpandedDepts] = useState<Record<string, boolean>>({});

    const toggleDepartment = (
        department: DepartmentOption,
        checked: boolean,
    ) => {
        if (disabled) return;

        const nextDepts = checked
            ? Array.from(new Set([...selectedDepartments, department.code]))
            : selectedDepartments.filter((d) => d !== department.code);

        setData('fee_exempted_departments', nextDepts);

        // If untoggling department, clean up any specific programs for it
        if (!checked && department.programs) {
            const deptProgramCodes = new Set(
                department.programs.map((p) => p.code),
            );
            const nextPrograms = selectedPrograms.filter(
                (p) => !deptProgramCodes.has(p),
            );
            setData('fee_exempted_programs', nextPrograms);
        }

        // Auto-expand newly checked department
        if (checked) {
            setExpandedDepts((prev) => ({ ...prev, [department.code]: true }));
        }
    };

    const toggleExpand = (deptCode: string) => {
        setExpandedDepts((prev) => ({
            ...prev,
            [deptCode]: !prev[deptCode],
        }));
    };

    const setDepartmentProgramMode = (
        department: DepartmentOption,
        mode: 'all' | 'specific',
    ) => {
        if (disabled || !department.programs) return;
        const deptProgramCodes = new Set(
            department.programs.map((p) => p.code),
        );

        if (mode === 'all') {
            // Clearing program restrictions for this department means all its programs are exempt
            const nextPrograms = selectedPrograms.filter(
                (p) => !deptProgramCodes.has(p),
            );
            setData('fee_exempted_programs', nextPrograms);
        } else {
            // Default to selecting the first program or all programs so organizer can customize
            const nextPrograms = Array.from(
                new Set([
                    ...selectedPrograms,
                    ...department.programs.map((p) => p.code),
                ]),
            );
            setData('fee_exempted_programs', nextPrograms);
        }
    };

    const toggleProgram = (programCode: string, checked: boolean) => {
        if (disabled) return;
        const next = checked
            ? Array.from(new Set([...selectedPrograms, programCode]))
            : selectedPrograms.filter((code) => code !== programCode);

        setData('fee_exempted_programs', next);
    };

    const selectAllProgramsForDept = (department: DepartmentOption) => {
        if (disabled || !department.programs) return;
        const next = Array.from(
            new Set([
                ...selectedPrograms,
                ...department.programs.map((p) => p.code),
            ]),
        );
        setData('fee_exempted_programs', next);
    };

    // Summary of exemptions
    const exemptionSummary = useMemo(() => {
        if (selectedDepartments.length === 0) {
            return null;
        }

        return selectedDepartments.map((deptCode) => {
            const dept = departments.find((d) => d.code === deptCode);
            if (!dept) return { code: deptCode, label: deptCode, details: 'All programs exempt' };

            const deptPrograms = dept.programs || [];
            const deptProgramCodes = new Set(deptPrograms.map((p) => p.code));
            const activePrograms = selectedPrograms.filter((code) =>
                deptProgramCodes.has(code),
            );

            if (activePrograms.length === 0 || deptPrograms.length === 0) {
                return {
                    code: dept.code,
                    label: dept.label,
                    details: 'All programs exempt',
                };
            }

            const activeLabels = activePrograms.map((c) => {
                const found = deptPrograms.find((p) => p.code === c);
                return found ? found.code : c;
            });

            return {
                code: dept.code,
                label: dept.label,
                details: `Specific programs: ${activeLabels.join(', ')}`,
            };
        });
    }, [selectedDepartments, selectedPrograms, departments]);

    return (
        <div className="space-y-4 rounded-lg border border-primary/20 bg-primary/5 p-4">
            <div className="flex items-start gap-3">
                <Gift className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <Label className="text-sm font-semibold text-foreground">
                            Fee Exemptions by Department & Program
                        </Label>
                        <Badge variant="outline" className="border-primary/30 text-xs text-primary">
                            Optional
                        </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Exempt specific departments or academic programs from paying this registration fee. Students from exempted programs will register for free (fee automatically waived).
                    </p>
                </div>
            </div>

            {/* Department Checkbox List */}
            <div className="space-y-2 pt-1">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Select Exempted Departments
                </Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {departments.map((department) => {
                        const isSelected = selectedDepartments.includes(department.code);
                        const deptPrograms = department.programs || [];
                        const deptProgramCodes = new Set(deptPrograms.map((p) => p.code));
                        const activePrograms = selectedPrograms.filter((code) =>
                            deptProgramCodes.has(code),
                        );
                        const isSpecific = isSelected && activePrograms.length > 0;

                        return (
                            <label
                                key={department.code}
                                className={`flex cursor-pointer items-start gap-3 rounded-md border p-2.5 transition-colors ${
                                    isSelected
                                        ? 'border-primary/50 bg-background shadow-xs'
                                        : 'border-border/70 bg-background/50 hover:bg-background'
                                }`}
                            >
                                <Checkbox
                                    checked={isSelected}
                                    disabled={disabled}
                                    onCheckedChange={(checked) =>
                                        toggleDepartment(department, checked === true)
                                    }
                                    className="mt-0.5"
                                />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-xs font-bold text-foreground">
                                            {department.code}
                                        </span>
                                        {isSelected && (
                                            <Badge
                                                variant="secondary"
                                                className="text-[10px] px-1.5 py-0 font-medium"
                                            >
                                                {isSpecific
                                                    ? `${activePrograms.length} program${activePrograms.length > 1 ? 's' : ''}`
                                                    : 'All programs'}
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="line-clamp-1 text-xs text-muted-foreground">
                                        {department.label}
                                    </p>
                                </div>
                            </label>
                        );
                    })}
                </div>
            </div>

            {/* Program-level exemption controls for selected departments */}
            {selectedDepartments.length > 0 && (
                <div className="space-y-3 pt-2">
                    <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        Configure Program Exemptions
                    </Label>

                    {selectedDepartments.map((deptCode) => {
                        const department = departments.find((d) => d.code === deptCode);
                        if (!department) return null;

                        const deptPrograms = department.programs || [];
                        const deptProgramCodes = new Set(deptPrograms.map((p) => p.code));
                        const activePrograms = selectedPrograms.filter((code) =>
                            deptProgramCodes.has(code),
                        );
                        const isSpecific = activePrograms.length > 0;
                        const isExpanded = expandedDepts[deptCode] ?? true;

                        return (
                            <div
                                key={deptCode}
                                className="rounded-lg border border-border bg-card p-3 shadow-xs space-y-3"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-sm">
                                            {department.code}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            — {department.label}
                                        </span>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => toggleExpand(deptCode)}
                                        className="h-7 px-2 text-xs"
                                    >
                                        {isExpanded ? (
                                            <ChevronUp className="h-3.5 w-3.5" />
                                        ) : (
                                            <ChevronDown className="h-3.5 w-3.5" />
                                        )}
                                    </Button>
                                </div>

                                {isExpanded && (
                                    <div className="space-y-3 pt-1 border-t border-border/60">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-xs text-muted-foreground">
                                                Exemption scope:
                                            </span>
                                            <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs">
                                                <button
                                                    type="button"
                                                    disabled={disabled}
                                                    onClick={() =>
                                                        setDepartmentProgramMode(department, 'all')
                                                    }
                                                    className={`rounded-sm px-2.5 py-1 text-xs font-medium transition-all ${
                                                        !isSpecific
                                                            ? 'bg-background text-foreground shadow-xs'
                                                            : 'text-muted-foreground hover:text-foreground'
                                                    }`}
                                                >
                                                    All programs in {deptCode} exempt
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={disabled || deptPrograms.length === 0}
                                                    onClick={() =>
                                                        setDepartmentProgramMode(department, 'specific')
                                                    }
                                                    className={`rounded-sm px-2.5 py-1 text-xs font-medium transition-all ${
                                                        isSpecific
                                                            ? 'bg-background text-foreground shadow-xs'
                                                            : 'text-muted-foreground hover:text-foreground'
                                                    }`}
                                                >
                                                    Specific programs only
                                                </button>
                                            </div>
                                        </div>

                                        {isSpecific && (
                                            <div className="space-y-2 rounded-md border border-border/80 bg-muted/20 p-3">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-medium text-foreground">
                                                        Select exempt program(s):
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => selectAllProgramsForDept(department)}
                                                        className="h-6 px-2 text-[11px]"
                                                        disabled={disabled}
                                                    >
                                                        Select all
                                                    </Button>
                                                </div>

                                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                                    {deptPrograms.map((program) => {
                                                        const isProgChecked = activePrograms.includes(program.code);
                                                        return (
                                                            <label
                                                                key={program.code}
                                                                className={`flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                                                                    isProgChecked
                                                                        ? 'bg-primary/10 font-medium text-foreground'
                                                                        : 'text-muted-foreground hover:bg-muted/50'
                                                                }`}
                                                            >
                                                                <Checkbox
                                                                    checked={isProgChecked}
                                                                    disabled={disabled}
                                                                    onCheckedChange={(checked) =>
                                                                        toggleProgram(program.code, checked === true)
                                                                    }
                                                                />
                                                                <span className="truncate">
                                                                    <span className="font-semibold">{program.code}</span>
                                                                    {' - '}
                                                                    {program.name}
                                                                </span>
                                                            </label>
                                                        );
                                                    })}
                                                </div>

                                                {activePrograms.length === 0 && (
                                                    <p className="text-xs text-amber-600 dark:text-amber-400">
                                                        No programs selected yet. Select at least one program or switch to "All programs".
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Summary preview */}
            {exemptionSummary && exemptionSummary.length > 0 && (
                <div className="rounded-md border border-primary/20 bg-background/80 p-3 text-xs text-foreground space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-primary">
                        <Check className="h-3.5 w-3.5" />
                        <span>Active Exemption Summary:</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5 text-muted-foreground">
                        {exemptionSummary.map((item) => (
                            <li key={item.code}>
                                <span className="font-medium text-foreground">{item.code}</span>: {item.details}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {errors.fee_exempted_departments && (
                <p className="text-xs font-medium text-destructive">
                    {errors.fee_exempted_departments}
                </p>
            )}
            {errors.fee_exempted_programs && (
                <p className="text-xs font-medium text-destructive">
                    {errors.fee_exempted_programs}
                </p>
            )}
        </div>
    );
}
