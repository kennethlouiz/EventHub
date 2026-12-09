export interface EvaluationIndividualResponse {
    id: number;
    submitted_at: string | null;
    student: {
        id?: number | null;
        name?: string | null;
        student_number?: string | null;
        department?: string | null;
    };
    answers: {
        question_id: number;
        answer_text: string | null;
        answer_rating: number | null;
    }[];
}
export interface EvaluationResultQuestion {
    id: number;
    question_text: string;
    section_id?: number | null;
    section_title?: string | null;
    order: number;
}
export type ResponseSort =
    | 'name'
    | 'student_number'
    | 'department'
    | 'submitted_at';
/**
 * Filter and sort the supplied response collection in memory.
 *
 * This is presentation over the loaded dataset, not an authorization or server
 * query boundary; exports follow their controller's independent filter contract.
 */
export function evaluationResponseRows(
    responses: EvaluationIndividualResponse[],
    query: string,
    department: string,
    sort: ResponseSort,
    direction: 'asc' | 'desc',
) {
    const search = query.trim().toLocaleLowerCase();
    return responses
        .filter(
            (response) =>
                (department === 'all' ||
                    (response.student.department ?? '') === department) &&
                [
                    response.student.name,
                    response.student.student_number,
                    response.student.department,
                ]
                    .join(' ')
                    .toLocaleLowerCase()
                    .includes(search),
        )
        .sort((left, right) => {
            const comparison =
                sort === 'submitted_at'
                    ? (Date.parse(left.submitted_at ?? '') || 0) -
                      (Date.parse(right.submitted_at ?? '') || 0)
                    : (left.student[sort] ?? '').localeCompare(
                          right.student[sort] ?? '',
                          undefined,
                          { numeric: true },
                      );
            return (
                (comparison || left.id - right.id) *
                (direction === 'asc' ? 1 : -1)
            );
        });
}
export function evaluationResponsePage(
    rows: EvaluationIndividualResponse[],
    page: number,
    size: number,
) {
    const pages = Math.max(1, Math.ceil(rows.length / size));
    const current = Math.min(Math.max(page, 1), pages);
    return {
        current,
        pages,
        rows: rows.slice((current - 1) * size, current * size),
    };
}
export function evaluationAnswerText(
    response: EvaluationIndividualResponse,
    questionId: number,
): string {
    const answer = response.answers.find(
        (item) => item.question_id === questionId,
    );
    if (answer?.answer_rating != null) return answer.answer_rating + '/5';
    return answer?.answer_text?.trim() ? answer.answer_text : 'Not answered';
}
