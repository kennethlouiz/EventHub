import {
    ArrowDown,
    ArrowUp,
    ChevronLeft,
    ChevronRight,
    Search,
} from 'lucide-react';
import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type {
    EvaluationIndividualResponse,
    EvaluationResultQuestion,
    ResponseSort,
} from '@/lib/evaluation-responses';
import {
    evaluationAnswerText,
    evaluationResponsePage,
    evaluationResponseRows,
} from '@/lib/evaluation-responses';

export function EvaluationResponsesTable({
    responses,
    questions,
}: {
    responses: EvaluationIndividualResponse[];
    questions: EvaluationResultQuestion[];
}) {
    const [query, setQuery] = useState('');
    const [department, setDepartment] = useState('all');
    const [sort, setSort] = useState<ResponseSort>('submitted_at');
    const [direction, setDirection] = useState<'asc' | 'desc'>('desc');
    const [size, setSize] = useState(10);
    const [page, setPage] = useState(1);
    const [selected, setSelected] =
        useState<EvaluationIndividualResponse | null>(null);
    const returnFocus = useRef<HTMLButtonElement | null>(null);
    const departments = [
        ...new Set(
            responses
                .map((response) => response.student.department)
                .filter((value): value is string => Boolean(value)),
        ),
    ].sort();
    const filtered = evaluationResponseRows(
        responses,
        query,
        department,
        sort,
        direction,
    );
    const pagination = evaluationResponsePage(filtered, page, size);
    const date = (value: string | null) =>
        value ? new Date(value).toLocaleString() : 'Not recorded';
    const sortBy = (column: ResponseSort) => {
        setDirection(sort === column && direction === 'asc' ? 'desc' : 'asc');
        setSort(column);
        setPage(1);
    };
    const columns: { id: ResponseSort; label: string }[] = [
        { id: 'name', label: 'Student name' },
        { id: 'student_number', label: 'Student number' },
        { id: 'department', label: 'Department' },
        { id: 'submitted_at', label: 'Submitted at' },
    ];
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
                <div className="relative min-w-60 flex-1">
                    <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
                    <Input
                        aria-label="Search evaluation responses"
                        placeholder="Search name, student number, or department..."
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setPage(1);
                        }}
                        className="pl-9"
                    />
                </div>
                <Select
                    value={department}
                    onValueChange={(value) => {
                        setDepartment(value);
                        setPage(1);
                    }}
                >
                    <SelectTrigger
                        className="w-52"
                        aria-label="Filter department"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All departments</SelectItem>
                        {departments.map((value) => (
                            <SelectItem key={value} value={value}>
                                {value}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Select
                    value={String(size)}
                    onValueChange={(value) => {
                        setSize(Number(value));
                        setPage(1);
                    }}
                >
                    <SelectTrigger className="w-36" aria-label="Rows per page">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {[10, 25, 50].map((value) => (
                            <SelectItem key={value} value={String(value)}>
                                {value} rows
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <div className="rounded-xl border">
                <Table className="min-w-[720px]">
                    <TableHeader>
                        <TableRow>
                            {columns.map((column) => (
                                <TableHead
                                    key={column.id}
                                    aria-sort={
                                        sort === column.id
                                            ? direction === 'asc'
                                                ? 'ascending'
                                                : 'descending'
                                            : 'none'
                                    }
                                >
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => sortBy(column.id)}
                                    >
                                        {column.label}
                                        {sort === column.id &&
                                            (direction === 'asc' ? (
                                                <ArrowUp className="size-3" />
                                            ) : (
                                                <ArrowDown className="size-3" />
                                            ))}
                                    </Button>
                                </TableHead>
                            ))}
                            <TableHead>
                                <span className="sr-only">
                                    Response actions
                                </span>
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {pagination.rows.map((response) => (
                            <TableRow key={response.id}>
                                <TableCell className="font-medium">
                                    {response.student.name ??
                                        'Student unavailable'}
                                </TableCell>
                                <TableCell>
                                    {response.student.student_number ??
                                        'Not recorded'}
                                </TableCell>
                                <TableCell>
                                    {response.student.department ??
                                        'Not recorded'}
                                </TableCell>
                                <TableCell>
                                    {date(response.submitted_at)}
                                </TableCell>
                                <TableCell>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        aria-label={
                                            'View response from ' +
                                            (response.student.name ?? 'student')
                                        }
                                        onClick={(event) => {
                                            returnFocus.current =
                                                event.currentTarget;
                                            setSelected(response);
                                        }}
                                    >
                                        View response
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                        {pagination.rows.length === 0 && (
                            <TableRow>
                                <TableCell
                                    colSpan={5}
                                    className="py-8 text-center text-muted-foreground"
                                >
                                    {responses.length === 0
                                        ? 'No responses submitted yet.'
                                        : 'No responses match your search or department filter.'}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p role="status" className="text-sm text-muted-foreground">
                    {filtered.length} matching responses · Page{' '}
                    {pagination.current} of {pagination.pages}
                </p>
                <div className="flex gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pagination.current <= 1}
                        onClick={() => setPage(pagination.current - 1)}
                    >
                        <ChevronLeft className="size-4" />
                        Previous
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pagination.current >= pagination.pages}
                        onClick={() => setPage(pagination.current + 1)}
                    >
                        Next
                        <ChevronRight className="size-4" />
                    </Button>
                </div>
            </div>
            <Dialog
                open={selected !== null}
                onOpenChange={(open) => {
                    if (!open) setSelected(null);
                }}
            >
                <DialogContent
                    className="flex max-h-[85dvh] flex-col overflow-hidden sm:max-w-2xl"
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        returnFocus.current?.focus({ preventScroll: true });
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>
                            {selected?.student.name ?? 'Student unavailable'}
                        </DialogTitle>
                        <DialogDescription>
                            {selected?.student.student_number ??
                                'Student number not recorded'}{' '}
                            ·{' '}
                            {selected?.student.department ??
                                'Department not recorded'}
                            <br />
                            Submitted {date(selected?.submitted_at ?? null)}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="min-h-0 space-y-4 overflow-y-auto pr-2">
                        {selected &&
                            questions.map((question, index) => (
                                <section
                                    key={question.id}
                                    className="space-y-2"
                                >
                                    {question.section_title &&
                                        (index === 0 ||
                                            questions[index - 1].section_id !==
                                                question.section_id) && (
                                            <h3 className="border-b pb-2 font-semibold text-primary">
                                                {question.section_title}
                                            </h3>
                                        )}
                                    <h4 className="text-sm font-medium">
                                        {question.question_text}
                                    </h4>
                                    <p className="rounded-md bg-muted/40 p-3 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                                        {evaluationAnswerText(
                                            selected,
                                            question.id,
                                        )}
                                    </p>
                                </section>
                            ))}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
