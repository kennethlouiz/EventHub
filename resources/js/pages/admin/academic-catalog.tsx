import { Head, router, useForm } from '@inertiajs/react';
import {
    BookOpen,
    Building2,
    Pencil,
    Plus,
    Search,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
    index,
    storeCollege,
    updateCollege,
    storeProgram,
    updateProgram,
    destroyCollege,
    destroyProgram,
} from '@/actions/App/Http/Controllers/Admin/AcademicCatalogController';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    getDepartmentColors,
    getDepartmentHexColor,
} from '@/config/department-colors';
import { useAcademicCatalog } from '@/hooks/use-academic-catalog';
import AppLayout from '@/layouts/app-layout';
import { groupProgramsByCollege } from '@/lib/academic-catalog';
import type { AcademicProgram, College } from '@/types/academic-catalog';

const yearOptions = [
    '1st',
    '2nd',
    '3rd',
    '4th',
    '5th',
    '6th',
    '7th',
    '8th',
    '9th',
    '10th',
];
type Editor =
    | { kind: 'college'; record: College | null }
    | { kind: 'program'; record: AcademicProgram | null; collegeId?: number };

function CollegeEditor({
    record,
    close,
}: {
    record: College | null;
    close: () => void;
}) {
    const form = useForm({
        code: record?.code ?? '',
        name: record?.name ?? '',
        is_active: record?.is_active ?? true,
    });
    return (
        <form
            className="grid gap-5"
            onSubmit={(event) => {
                event.preventDefault();
                const options = { preserveScroll: true, onSuccess: close };
                if (record) form.patch(updateCollege.url(record.id), options);
                else form.post(storeCollege.url(), options);
            }}
        >
            <div className="grid gap-2">
                <Label htmlFor="college-code">College code</Label>
                <Input
                    id="college-code"
                    value={form.data.code}
                    disabled={Boolean(record)}
                    maxLength={32}
                    required
                    onChange={(event) =>
                        form.setData('code', event.target.value.toUpperCase())
                    }
                    placeholder="e.g. CCS"
                />
                <p className="text-xs text-muted-foreground">
                    The code stays fixed after creation.
                </p>
                <InputError message={form.errors.code} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="college-name">College or campus name</Label>
                <Input
                    id="college-name"
                    value={form.data.name}
                    maxLength={191}
                    required
                    onChange={(event) =>
                        form.setData('name', event.target.value)
                    }
                />
                <InputError message={form.errors.name} />
            </div>
            <div className="flex items-center gap-2">
                <Checkbox
                    id="college-active"
                    checked={form.data.is_active}
                    onCheckedChange={(value) =>
                        form.setData('is_active', value === true)
                    }
                />
                <Label htmlFor="college-active">
                    Available for new selections
                </Label>
            </div>
            <InputError message={form.errors.is_active} />
            {!form.data.is_active && (
                <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                    Existing profiles, events, and reports retain this college.
                    Its programs will be hidden from new selections under this
                    college.
                </p>
            )}
            <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={close}>
                    Cancel
                </Button>
                <Button disabled={form.processing}>
                    {form.processing ? 'Saving…' : 'Save college'}
                </Button>
            </div>
        </form>
    );
}

function ProgramEditor({
    record,
    initialCollegeId,
    close,
}: {
    record: AcademicProgram | null;
    initialCollegeId?: number;
    close: () => void;
}) {
    const catalog = useAcademicCatalog();
    const form = useForm({
        code: record?.code ?? '',
        name: record?.name ?? '',
        is_active: record?.is_active ?? true,
        college_ids:
            record?.colleges
                .filter((offering) => offering.is_active)
                .map((offering) => offering.id) ??
            (initialCollegeId === undefined ? [] : [initialCollegeId]),
        year_levels: record?.year_levels ?? yearOptions.slice(0, 4),
        sections: record?.sections ?? ['A', 'B', 'C', 'D'],
    });
    const [sectionText, setSectionText] = useState(
        form.data.sections.join(', '),
    );
    const errorFor = (field: string) =>
        Object.entries(form.errors)
            .filter(([key]) => key === field || key.startsWith(field + '.'))
            .map(([, message]) => message)
            .join(' ');
    return (
        <form
            className="grid gap-5"
            onSubmit={(event) => {
                event.preventDefault();
                form.transform((data) => ({
                    ...data,
                    sections: sectionText
                        .split(',')
                        .map((section) => section.trim())
                        .filter(Boolean),
                }));
                const options = { preserveScroll: true, onSuccess: close };
                if (record) form.patch(updateProgram.url(record.id), options);
                else form.post(storeProgram.url(), options);
            }}
        >
            <div className="grid gap-2">
                <Label htmlFor="program-code">Program code</Label>
                <Input
                    id="program-code"
                    value={form.data.code}
                    disabled={Boolean(record)}
                    maxLength={32}
                    required
                    placeholder="e.g. BSIT"
                    onChange={(event) =>
                        form.setData('code', event.target.value)
                    }
                />
                <p className="text-xs text-muted-foreground">
                    The code stays fixed after creation.
                </p>
                <InputError message={form.errors.code} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="program-name">Program name</Label>
                <Input
                    id="program-name"
                    value={form.data.name}
                    maxLength={191}
                    required
                    onChange={(event) =>
                        form.setData('name', event.target.value)
                    }
                />
                <InputError message={form.errors.name} />
            </div>
            <fieldset className="grid gap-3">
                <legend className="mb-2 text-sm font-medium">Offered by</legend>
                <p className="text-xs text-muted-foreground">
                    Select one or more colleges or campuses. Removing an
                    offering preserves its historical records.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                    {catalog.colleges.map((college) => (
                        <div
                            key={college.id}
                            className="flex items-start gap-2"
                        >
                            <Checkbox
                                id={'offering-' + college.id}
                                checked={form.data.college_ids.includes(
                                    college.id,
                                )}
                                onCheckedChange={(checked) =>
                                    form.setData(
                                        'college_ids',
                                        checked
                                            ? [
                                                  ...form.data.college_ids,
                                                  college.id,
                                              ]
                                            : form.data.college_ids.filter(
                                                  (id) => id !== college.id,
                                              ),
                                    )
                                }
                            />
                            <Label
                                htmlFor={'offering-' + college.id}
                                className="text-sm leading-snug"
                            >
                                {college.code} — {college.name}
                                {!college.is_active && ' (inactive)'}
                            </Label>
                        </div>
                    ))}
                </div>
                <InputError message={errorFor('college_ids')} />
            </fieldset>
            <fieldset className="grid gap-3">
                <legend className="mb-2 text-sm font-medium">
                    Available year levels
                </legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {yearOptions.map((year) => (
                        <div key={year} className="flex items-center gap-2">
                            <Checkbox
                                id={'year-' + year}
                                checked={form.data.year_levels.includes(year)}
                                onCheckedChange={(checked) =>
                                    form.setData(
                                        'year_levels',
                                        yearOptions.filter((option) =>
                                            option === year
                                                ? checked === true
                                                : form.data.year_levels.includes(
                                                      option,
                                                  ),
                                        ),
                                    )
                                }
                            />
                            <Label htmlFor={'year-' + year}>{year}</Label>
                        </div>
                    ))}
                </div>
                <InputError message={errorFor('year_levels')} />
            </fieldset>
            <div className="grid gap-2">
                <Label htmlFor="program-sections">Sections</Label>
                <Textarea
                    id="program-sections"
                    value={sectionText}
                    onChange={(event) => setSectionText(event.target.value)}
                    rows={2}
                    required
                    placeholder="A, B, C, D"
                />
                <p className="text-xs text-muted-foreground">
                    Separate section labels with commas. Existing saved values
                    remain valid when unchanged.
                </p>
                <InputError message={errorFor('sections')} />
            </div>
            <div className="flex items-center gap-2">
                <Checkbox
                    id="program-active"
                    checked={form.data.is_active}
                    onCheckedChange={(value) =>
                        form.setData('is_active', value === true)
                    }
                />
                <Label htmlFor="program-active">
                    Available for new selections
                </Label>
            </div>
            <InputError message={form.errors.is_active} />
            {!form.data.is_active && (
                <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                    Existing profiles and event rules retain this program.
                </p>
            )}
            <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={close}>
                    Cancel
                </Button>
                <Button disabled={form.processing}>
                    {form.processing ? 'Saving…' : 'Save program'}
                </Button>
            </div>
        </form>
    );
}

/**
 * Manage colleges and shared program offerings with validated editor/delete flows.
 *
 * Inactive entries preserve historical choices. Deletion is requested explicitly;
 * the server rejects alias-based historical references and recommends deactivation.
 */
export default function AcademicCatalogPage() {
    const catalog = useAcademicCatalog();
    const [tab, setTab] = useState<'colleges' | 'programs'>('colleges');
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
    const [collegeFilter, setCollegeFilter] = useState('all');
    const [editor, setEditor] = useState<Editor | null>(null);
    const [deleting, setDeleting] = useState<{
        kind: 'college' | 'program';
        record: College;
    } | null>(null);
    const [deletionError, setDeletionError] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);

    const confirmDeletion = () => {
        if (!deleting || isDeleting) return;
        const { kind, record } = deleting;
        setIsDeleting(true);
        setDeletionError('');
        router.delete(
            kind === 'college'
                ? destroyCollege.url(record.id)
                : destroyProgram.url(record.id),
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setDeleting(null);
                    if (kind === 'college') {
                        setCollegeFilter((current) =>
                            current === String(record.id) ? 'all' : current,
                        );
                    }
                },
                onError: (errors) =>
                    setDeletionError(
                        errors.deletion ??
                            'Unable to delete this entry. Please try again.',
                    ),
                onFinish: () => setIsDeleting(false),
            },
        );
    };
    const query = search.trim().toLowerCase();
    const matchesQuery = (entry: College) =>
        (entry.code + ' ' + entry.name).toLowerCase().includes(query);
    const matchesStatus = (entry: College) =>
        status === 'all' || entry.is_active === (status === 'active');
    const colleges = catalog.colleges.filter(
        (college) => matchesQuery(college) && matchesStatus(college),
    );
    const programGroups = groupProgramsByCollege(
        catalog,
        search,
        status,
        collegeFilter === 'all' ? undefined : Number(collegeFilter),
    );
    const hasFilters =
        Boolean(query) ||
        status !== 'all' ||
        (tab === 'programs' && collegeFilter !== 'all');

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Admin', href: '/admin/dashboard' },
                { title: 'Academic Catalog', href: index.url() },
            ]}
        >
            <Head title="Academic Catalog" />
            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 md:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Academic Catalog
                        </h1>
                        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                            Maintain colleges, programs, and academic choices
                            used throughout EventHub. Delete unused entries or
                            deactivate entries to preserve existing records.
                        </p>
                    </div>
                    <Button
                        onClick={() =>
                            setEditor(
                                tab === 'colleges'
                                    ? { kind: 'college', record: null }
                                    : {
                                          kind: 'program',
                                          record: null,
                                          collegeId:
                                              collegeFilter === 'all'
                                                  ? undefined
                                                  : Number(collegeFilter),
                                      },
                            )
                        }
                    >
                        <Plus className="mr-2 size-4" />
                        Add {tab === 'colleges' ? 'college' : 'program'}
                    </Button>
                </div>

                <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                    <span className="rounded-full border bg-card px-3 py-1.5">
                        <strong className="text-foreground">
                            {
                                catalog.colleges.filter(
                                    (college) => college.is_active,
                                ).length
                            }
                        </strong>{' '}
                        active colleges
                    </span>
                    <span className="rounded-full border bg-card px-3 py-1.5">
                        <strong className="text-foreground">
                            {
                                catalog.programs.filter(
                                    (program) => program.is_active,
                                ).length
                            }
                        </strong>{' '}
                        active programs
                    </span>
                </div>
                <div
                    className="flex gap-2"
                    role="group"
                    aria-label="Catalog category"
                >
                    <Button
                        variant={tab === 'colleges' ? 'default' : 'outline'}
                        aria-pressed={tab === 'colleges'}
                        onClick={() => setTab('colleges')}
                    >
                        Colleges
                    </Button>
                    <Button
                        variant={tab === 'programs' ? 'default' : 'outline'}
                        aria-pressed={tab === 'programs'}
                        onClick={() => setTab('programs')}
                    >
                        Programs
                    </Button>
                </div>
                <div className="flex flex-wrap gap-3">
                    <div className="relative min-w-56 flex-1">
                        <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
                        <Input
                            aria-label="Search catalog"
                            placeholder="Search by code or name..."
                            className="pl-9"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </div>
                    <select
                        className="rounded-md border bg-background px-3 py-2 text-sm"
                        aria-label="Filter by status"
                        value={status}
                        onChange={(event) =>
                            setStatus(event.target.value as typeof status)
                        }
                    >
                        <option value="all">All statuses</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                    {tab === 'programs' && (
                        <select
                            className="rounded-md border bg-background px-3 py-2 text-sm"
                            aria-label="Filter programs by college"
                            value={collegeFilter}
                            onChange={(event) =>
                                setCollegeFilter(event.target.value)
                            }
                        >
                            <option value="all">All colleges</option>
                            {catalog.colleges.map((college) => (
                                <option key={college.id} value={college.id}>
                                    {college.code} - {college.name}
                                </option>
                            ))}
                        </select>
                    )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold">
                            {tab === 'colleges'
                                ? 'Colleges and campuses'
                                : 'Programs by college'}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {tab === 'colleges'
                                ? colleges.length +
                                  ' of ' +
                                  catalog.colleges.length +
                                  ' colleges shown'
                                : programGroups.length +
                                  ' groups shown; shared programs appear in each offering college'}
                        </p>
                    </div>
                    {hasFilters && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setSearch('');
                                setStatus('all');
                                setCollegeFilter('all');
                            }}
                        >
                            Clear filters
                        </Button>
                    )}
                </div>
                {tab === 'colleges' ? (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {colleges.map((college) => {
                            const colors = getDepartmentColors(college.code);
                            const programCount = catalog.programs.filter(
                                (program) =>
                                    program.colleges.some(
                                        (offering) =>
                                            offering.id === college.id,
                                    ),
                            ).length;
                            return (
                                <Card
                                    key={college.id}
                                    className="gap-0 overflow-hidden border-l-4"
                                    style={{
                                        borderLeftColor: getDepartmentHexColor(
                                            college.code,
                                        ),
                                    }}
                                >
                                    <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
                                        <div className="flex min-w-0 items-start gap-3">
                                            <div
                                                className={
                                                    'shrink-0 rounded-xl p-2.5 ' +
                                                    colors.className
                                                }
                                            >
                                                <Building2 className="size-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold tracking-wide text-muted-foreground">
                                                    {college.code}
                                                </p>
                                                <CardTitle className="mt-1 text-base leading-snug">
                                                    {college.name}
                                                </CardTitle>
                                            </div>
                                        </div>
                                        <Badge
                                            variant={
                                                college.is_active
                                                    ? 'secondary'
                                                    : 'outline'
                                            }
                                        >
                                            {college.is_active
                                                ? 'Active'
                                                : 'Inactive'}
                                        </Badge>
                                    </CardHeader>
                                    <CardContent className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                                        <p className="text-sm text-muted-foreground">
                                            <strong className="text-foreground">
                                                {programCount}
                                            </strong>{' '}
                                            {programCount === 1
                                                ? 'program'
                                                : 'programs'}
                                        </p>
                                        <div className="flex gap-1">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                aria-label={
                                                    'View programs in ' +
                                                    college.name
                                                }
                                                onClick={() => {
                                                    setCollegeFilter(
                                                        String(college.id),
                                                    );
                                                    setTab('programs');
                                                }}
                                            >
                                                View programs
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() =>
                                                    setEditor({
                                                        kind: 'college',
                                                        record: college,
                                                    })
                                                }
                                                aria-label={
                                                    'Edit ' + college.name
                                                }
                                            >
                                                <Pencil className="size-4" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="text-destructive hover:text-destructive"
                                                aria-label={
                                                    'Delete ' + college.name
                                                }
                                                onClick={() => {
                                                    setDeletionError('');
                                                    setDeleting({
                                                        kind: 'college',
                                                        record: college,
                                                    });
                                                }}
                                            >
                                                <Trash2 className="size-4" />
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                        {colleges.length === 0 && (
                            <div className="col-span-full rounded-xl border bg-card p-10 text-center text-muted-foreground">
                                No colleges match your filters.
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="space-y-5">
                        {programGroups.map(({ college, programs }) => {
                            const colors = getDepartmentColors(
                                college?.code ?? '',
                            );
                            return (
                                <Card
                                    key={college?.id ?? 'unassigned'}
                                    className="gap-0 overflow-hidden border-l-4"
                                    style={{
                                        borderLeftColor: getDepartmentHexColor(
                                            college?.code ?? '',
                                        ),
                                    }}
                                >
                                    <CardHeader className="flex flex-wrap items-start justify-between gap-3 border-b pb-4 sm:flex-row sm:items-center">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div
                                                className={
                                                    'shrink-0 rounded-xl p-2.5 ' +
                                                    colors.className
                                                }
                                            >
                                                <Building2 className="size-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <CardTitle className="text-base">
                                                        {college?.name ??
                                                            'Unassigned programs'}
                                                    </CardTitle>
                                                    {college &&
                                                        !college.is_active && (
                                                            <Badge variant="outline">
                                                                Inactive college
                                                            </Badge>
                                                        )}
                                                </div>
                                                <p className="mt-1 text-xs text-muted-foreground">
                                                    {college
                                                        ? college.code + ' - '
                                                        : ''}
                                                    {programs.length}{' '}
                                                    {programs.length === 1
                                                        ? 'program'
                                                        : 'programs'}
                                                </p>
                                            </div>
                                        </div>
                                        {college && (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    setEditor({
                                                        kind: 'program',
                                                        record: null,
                                                        collegeId: college.id,
                                                    })
                                                }
                                            >
                                                <Plus className="mr-2 size-4" />{' '}
                                                Add program
                                            </Button>
                                        )}
                                    </CardHeader>
                                    <CardContent className="pt-4">
                                        {programs.length === 0 ? (
                                            <p className="py-4 text-center text-sm text-muted-foreground">
                                                No programs are linked to this
                                                college yet.
                                            </p>
                                        ) : (
                                            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                                                {programs.map((program) => {
                                                    const offering =
                                                        program.colleges.find(
                                                            (item) =>
                                                                item.id ===
                                                                college?.id,
                                                        );
                                                    return (
                                                        <div
                                                            key={program.id}
                                                            className="flex flex-col justify-between gap-4 rounded-xl border bg-background p-4"
                                                        >
                                                            <div className="flex items-start gap-3">
                                                                <div
                                                                    className={
                                                                        'shrink-0 rounded-lg p-2 ' +
                                                                        colors.className
                                                                    }
                                                                >
                                                                    <BookOpen className="size-4" />
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="text-xs font-bold text-muted-foreground">
                                                                        {
                                                                            program.code
                                                                        }
                                                                    </p>
                                                                    <h3 className="mt-1 leading-snug font-semibold">
                                                                        {
                                                                            program.name
                                                                        }
                                                                    </h3>
                                                                </div>
                                                            </div>
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <div className="space-y-1 text-xs text-muted-foreground">
                                                                    <p>
                                                                        Year
                                                                        levels:{' '}
                                                                        {program.year_levels.join(
                                                                            ', ',
                                                                        )}{' '}
                                                                        |
                                                                        Sections:{' '}
                                                                        {
                                                                            program
                                                                                .sections
                                                                                .length
                                                                        }
                                                                    </p>
                                                                    {college &&
                                                                        !offering?.is_active && (
                                                                            <p>
                                                                                Inactive
                                                                                offering
                                                                            </p>
                                                                        )}
                                                                </div>
                                                                <div className="flex items-center gap-1">
                                                                    <Badge
                                                                        variant={
                                                                            program.is_active
                                                                                ? 'secondary'
                                                                                : 'outline'
                                                                        }
                                                                    >
                                                                        {program.is_active
                                                                            ? 'Active'
                                                                            : 'Inactive'}
                                                                    </Badge>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        onClick={() =>
                                                                            setEditor(
                                                                                {
                                                                                    kind: 'program',
                                                                                    record: program,
                                                                                },
                                                                            )
                                                                        }
                                                                        aria-label={
                                                                            'Edit ' +
                                                                            program.name
                                                                        }
                                                                    >
                                                                        <Pencil className="size-4" />
                                                                    </Button>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className="text-destructive hover:text-destructive"
                                                                        aria-label={
                                                                            'Delete ' +
                                                                            program.name
                                                                        }
                                                                        onClick={() => {
                                                                            setDeletionError(
                                                                                '',
                                                                            );
                                                                            setDeleting(
                                                                                {
                                                                                    kind: 'program',
                                                                                    record: program,
                                                                                },
                                                                            );
                                                                        }}
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            );
                        })}
                        {programGroups.length === 0 && (
                            <div className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
                                No programs match your filters.
                            </div>
                        )}
                    </div>
                )}
            </div>
            <Dialog
                open={deleting !== null}
                onOpenChange={(open) => {
                    if (!open && !isDeleting) setDeleting(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete {deleting?.kind}?</DialogTitle>
                        <DialogDescription>
                            Permanently delete {deleting?.record.name} (
                            {deleting?.record.code})?
                            {deleting?.kind === 'college'
                                ? ' Its program assignments will be removed. Programs themselves will be kept.'
                                : ' This program will be removed from every offering college.'}{' '}
                            Entries used by existing records cannot be deleted;
                            deactivate them instead.
                        </DialogDescription>
                    </DialogHeader>
                    {deletionError && (
                        <p role="alert" className="text-sm text-destructive">
                            {deletionError}
                        </p>
                    )}
                    <DialogFooter>
                        <Button
                            variant="outline"
                            disabled={isDeleting}
                            onClick={() => setDeleting(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            disabled={isDeleting}
                            onClick={confirmDeletion}
                        >
                            {isDeleting ? 'Deleting…' : 'Delete permanently'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog
                open={editor !== null}
                onOpenChange={(open) => {
                    if (!open) setEditor(null);
                }}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>
                            {editor?.record ? 'Edit' : 'Add'}{' '}
                            {editor?.kind === 'college'
                                ? 'college or campus'
                                : 'academic program'}
                        </DialogTitle>
                        <DialogDescription>
                            Names can be changed. Codes remain fixed to keep
                            profiles and event rules connected.
                        </DialogDescription>
                    </DialogHeader>
                    {editor?.kind === 'college' && (
                        <CollegeEditor
                            key={'college-' + (editor.record?.id ?? 'new')}
                            record={editor.record}
                            close={() => setEditor(null)}
                        />
                    )}
                    {editor?.kind === 'program' && (
                        <ProgramEditor
                            key={'program-' + (editor.record?.id ?? 'new')}
                            record={editor.record}
                            initialCollegeId={editor.collegeId}
                            close={() => setEditor(null)}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
