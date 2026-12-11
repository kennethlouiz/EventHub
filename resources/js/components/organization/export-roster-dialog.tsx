import {
    ArrowUpDown,
    Download,
    FileSpreadsheet,
    FileText,
    Filter,
    PenTool,
    RotateCcw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export type ExportFormat = 'csv' | 'pdf';

export type RosterSortOption =
    | 'class'
    | 'name_asc'
    | 'name_desc'
    | 'time_asc'
    | 'time_desc'
    | 'status';

export const DEFAULT_ROSTER_SORT_OPTIONS: Array<{
    value: RosterSortOption;
    label: string;
}> = [
    { value: 'class', label: 'Department, Year & Section (Default)' },
    { value: 'name_asc', label: 'Name (A – Z)' },
    { value: 'name_desc', label: 'Name (Z – A)' },
    { value: 'time_asc', label: 'Time (Earliest First)' },
    { value: 'time_desc', label: 'Time (Latest First)' },
    { value: 'status', label: 'Attendance Status (Check-in / Late)' },
];

export interface ExportRosterRecord {
    department: string;
    courseCode: string;
    courseLabel: string;
    yearLevel: string;
    section: string;
    matchesContext?: (contextValue: string) => boolean;
}

export interface ExportRosterFilterState {
    department: string;
    course: string;
    yearLevel: string;
    section: string;
    contextFilter?: string;
    sort?: RosterSortOption | string;
}

export interface ExportRosterSubmitPayload extends ExportRosterFilterState {
    format: ExportFormat;
    includeSignature: boolean;
    sort: string;
}

export interface ExportRosterDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    initialFormat?: ExportFormat;
    initialFilters: ExportRosterFilterState;
    records: ExportRosterRecord[];
    contextFilterConfig?: {
        label: string;
        options: Array<{ value: string; label: string }>;
    };
    onExport: (payload: ExportRosterSubmitPayload) => void;
}

export default function ExportRosterDialog({
    open,
    onOpenChange,
    title,
    description,
    initialFormat = 'csv',
    initialFilters,
    records,
    contextFilterConfig,
    onExport,
}: ExportRosterDialogProps) {
    const [format, setFormat] = useState<ExportFormat>(initialFormat);
    const [department, setDepartment] = useState<string>(
        initialFilters.department || 'all',
    );
    const [course, setCourse] = useState<string>(
        initialFilters.course || 'all',
    );
    const [yearLevel, setYearLevel] = useState<string>(
        initialFilters.yearLevel || 'all',
    );
    const [section, setSection] = useState<string>(
        initialFilters.section || 'all',
    );
    const [contextFilter, setContextFilter] = useState<string>(
        initialFilters.contextFilter || 'all',
    );
    const [sort, setSort] = useState<string>(initialFilters.sort || 'class');
    const [includeSignature, setIncludeSignature] = useState<boolean>(true);

    useEffect(() => {
        if (open) {
            setFormat(initialFormat);
            setDepartment(initialFilters.department || 'all');
            setCourse(initialFilters.course || 'all');
            setYearLevel(initialFilters.yearLevel || 'all');
            setSection(initialFilters.section || 'all');
            setContextFilter(initialFilters.contextFilter || 'all');
            setSort(initialFilters.sort || 'class');
            setIncludeSignature(true);
        }
    }, [
        open,
        initialFormat,
        initialFilters.department,
        initialFilters.course,
        initialFilters.yearLevel,
        initialFilters.section,
        initialFilters.contextFilter,
        initialFilters.sort,
    ]);

    const departmentOptions = useMemo(() => {
        const set = new Set<string>();
        records.forEach((r) => {
            if (r.department) {
                set.add(r.department);
            }
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [records]);

    const courseOptions = useMemo(() => {
        const map = new Map<string, string>();
        records.forEach((r) => {
            if (department !== 'all' && r.department !== department) {
                return;
            }
            if (r.courseCode) {
                map.set(r.courseCode, r.courseLabel || r.courseCode);
            }
        });
        return Array.from(map.entries()).sort(([, a], [, b]) =>
            a.localeCompare(b),
        );
    }, [records, department]);

    const yearOptions = useMemo(() => {
        const set = new Set<string>();
        records.forEach((r) => {
            if (department !== 'all' && r.department !== department) {
                return;
            }
            if (course !== 'all' && r.courseCode !== course) {
                return;
            }
            if (r.yearLevel) {
                set.add(r.yearLevel);
            }
        });
        return Array.from(set).sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true }),
        );
    }, [records, department, course]);

    const sectionOptions = useMemo(() => {
        const set = new Set<string>();
        records.forEach((r) => {
            if (department !== 'all' && r.department !== department) {
                return;
            }
            if (course !== 'all' && r.courseCode !== course) {
                return;
            }
            if (yearLevel !== 'all' && r.yearLevel !== yearLevel) {
                return;
            }
            if (r.section) {
                set.add(r.section);
            }
        });
        return Array.from(set).sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true }),
        );
    }, [records, department, course, yearLevel]);

    const matchingCount = useMemo(() => {
        return records.filter((r) => {
            if (
                contextFilterConfig &&
                contextFilter !== 'all' &&
                r.matchesContext &&
                !r.matchesContext(contextFilter)
            ) {
                return false;
            }
            if (department !== 'all' && r.department !== department) {
                return false;
            }
            if (course !== 'all' && r.courseCode !== course) {
                return false;
            }
            if (yearLevel !== 'all' && r.yearLevel !== yearLevel) {
                return false;
            }
            if (section !== 'all' && r.section !== section) {
                return false;
            }
            return true;
        }).length;
    }, [
        records,
        contextFilterConfig,
        contextFilter,
        department,
        course,
        yearLevel,
        section,
    ]);

    const hasCustomFilters =
        department !== 'all' ||
        course !== 'all' ||
        yearLevel !== 'all' ||
        section !== 'all';

    const resetDialogFilters = () => {
        setDepartment('all');
        setCourse('all');
        setYearLevel('all');
        setSection('all');
    };

    const handleDownload = () => {
        onExport({
            format,
            department,
            course,
            yearLevel,
            section,
            contextFilter,
            sort,
            includeSignature,
        });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-3 overflow-hidden p-4 sm:max-w-xl">
                <DialogHeader className="shrink-0 gap-1 pr-6">
                    <DialogTitle className="flex items-center gap-2 text-base">
                        <Download className="size-4 text-primary" />
                        {title}
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                        {description}
                    </DialogDescription>
                </DialogHeader>

                <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain py-1">
                    {/* Export Format Selection */}
                    <div className="space-y-2">
                        <Label className="text-xs font-semibold">
                            Download Format
                        </Label>
                        <div className="grid grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                onClick={() => setFormat('pdf')}
                                className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-left transition-all ${
                                    format === 'pdf'
                                        ? 'border-primary bg-primary/10 ring-1 ring-primary/40'
                                        : 'border-border/70 bg-muted/20 hover:bg-muted/50'
                                }`}
                            >
                                <div
                                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                                        format === 'pdf'
                                            ? 'bg-primary text-primary-foreground'
                                            : 'bg-muted text-muted-foreground'
                                    }`}
                                >
                                    <FileText className="size-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-foreground">
                                        PDF Document (.pdf)
                                    </p>
                                    <p className="text-[10px] text-muted-foreground">
                                        Print-ready sign-off sheet
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => setFormat('csv')}
                                className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-left transition-all ${
                                    format === 'csv'
                                        ? 'border-primary bg-primary/10 ring-1 ring-primary/40'
                                        : 'border-border/70 bg-muted/20 hover:bg-muted/50'
                                }`}
                            >
                                <div
                                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                                        format === 'csv'
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-muted text-muted-foreground'
                                    }`}
                                >
                                    <FileSpreadsheet className="size-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-foreground">
                                        CSV Spreadsheet (.csv)
                                    </p>
                                    <p className="text-[10px] text-muted-foreground">
                                        Excel &amp; Google Sheets
                                    </p>
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* Customizable Filters Section */}
                    <div className="space-y-2.5 rounded-xl border border-border/70 bg-muted/20 p-3">
                        <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                <Filter className="size-3.5 text-primary" />
                                Customizable Filters
                            </span>
                            {hasCustomFilters && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={resetDialogFilters}
                                    className="h-6 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                                >
                                    <RotateCcw className="size-3" />
                                    Reset
                                </Button>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {contextFilterConfig && (
                                <div className="min-w-0 space-y-1">
                                    <Label className="text-[11px] text-muted-foreground">
                                        {contextFilterConfig.label}
                                    </Label>
                                    <Select
                                        value={contextFilter}
                                        onValueChange={setContextFilter}
                                    >
                                        <SelectTrigger
                                            size="sm"
                                            className="w-full min-w-0 bg-background text-xs [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {contextFilterConfig.options.map(
                                                (opt) => (
                                                    <SelectItem
                                                        key={opt.value}
                                                        value={opt.value}
                                                    >
                                                        {opt.label}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            {/* Department */}
                            <div className="min-w-0 space-y-1">
                                <Label className="text-[11px] text-muted-foreground">
                                    Department
                                </Label>
                                <Select
                                    value={department}
                                    onValueChange={(val) => {
                                        setDepartment(val);
                                        setCourse('all');
                                    }}
                                >
                                    <SelectTrigger
                                        size="sm"
                                        className="w-full min-w-0 bg-background text-xs [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate"
                                    >
                                        <SelectValue placeholder="All Departments" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All Departments
                                        </SelectItem>
                                        {departmentOptions.map((dept) => (
                                            <SelectItem key={dept} value={dept}>
                                                {dept}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Course / Program */}
                            <div className="min-w-0 space-y-1">
                                <Label className="text-[11px] text-muted-foreground">
                                    Course / Program
                                </Label>
                                <Select
                                    value={course}
                                    onValueChange={setCourse}
                                >
                                    <SelectTrigger
                                        size="sm"
                                        className="w-full min-w-0 bg-background text-xs [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate"
                                    >
                                        <SelectValue placeholder="All Courses" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All Courses
                                        </SelectItem>
                                        {courseOptions.map(([code, label]) => (
                                            <SelectItem key={code} value={code}>
                                                {label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Year Level */}
                            <div className="min-w-0 space-y-1">
                                <Label className="text-[11px] text-muted-foreground">
                                    Year Level
                                </Label>
                                <Select
                                    value={yearLevel}
                                    onValueChange={setYearLevel}
                                >
                                    <SelectTrigger
                                        size="sm"
                                        className="w-full min-w-0 bg-background text-xs [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate"
                                    >
                                        <SelectValue placeholder="All Year Levels" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All Year Levels
                                        </SelectItem>
                                        {yearOptions.map((yr) => (
                                            <SelectItem key={yr} value={yr}>
                                                {yr} Year
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Section */}
                            <div className="min-w-0 space-y-1">
                                <Label className="text-[11px] text-muted-foreground">
                                    Section
                                </Label>
                                <Select
                                    value={section}
                                    onValueChange={setSection}
                                >
                                    <SelectTrigger
                                        size="sm"
                                        className="w-full min-w-0 bg-background text-xs [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate"
                                    >
                                        <SelectValue placeholder="All Sections" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All Sections
                                        </SelectItem>
                                        {sectionOptions.map((sec) => (
                                            <SelectItem key={sec} value={sec}>
                                                Section {sec}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            {/* Sort Order */}
                            <div className="min-w-0 space-y-1">
                                <Label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                    <ArrowUpDown className="size-3 text-primary" />
                                    Sort Order
                                </Label>
                                <Select value={sort} onValueChange={setSort}>
                                    <SelectTrigger
                                        size="sm"
                                        className="w-full min-w-0 bg-background text-xs [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {DEFAULT_ROSTER_SORT_OPTIONS.map(
                                            (opt) => (
                                                <SelectItem
                                                    key={opt.value}
                                                    value={opt.value}
                                                >
                                                    {opt.label}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>

                    {/* Signature Column Toggle */}
                    <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/20 p-3">
                        <Checkbox
                            id="include-signature-col"
                            checked={includeSignature}
                            onCheckedChange={(checked) =>
                                setIncludeSignature(Boolean(checked))
                            }
                            className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                            <Label
                                htmlFor="include-signature-col"
                                className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-foreground"
                            >
                                <PenTool className="size-3.5 text-primary" />
                                Include Signature Column
                            </Label>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                                Adds an extra blank Signature column for
                                physical sign-offs on printed PDFs and CSV
                                exports.
                            </p>
                        </div>
                    </div>

                    {/* Matching Records Summary */}
                    <div className="flex items-center justify-between rounded-lg border bg-background px-3 py-2 text-xs">
                        <span className="text-muted-foreground">
                            Records matching selected filters:
                        </span>
                        <Badge
                            variant={
                                matchingCount > 0 ? 'default' : 'secondary'
                            }
                            className="text-xs font-bold"
                        >
                            {matchingCount}{' '}
                            {matchingCount === 1 ? 'record' : 'records'}
                        </Badge>
                    </div>
                </div>

                <DialogFooter className="shrink-0 gap-2 border-t pt-3">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenChange(false)}
                        className="h-9 text-xs"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        onClick={handleDownload}
                        className="h-9 gap-1.5 text-xs"
                    >
                        <Download className="size-3.5" />
                        <span>
                            Download {format.toUpperCase()} ({matchingCount})
                        </span>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
