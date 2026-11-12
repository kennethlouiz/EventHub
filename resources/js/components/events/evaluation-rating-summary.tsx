import type { ReactNode } from 'react';

interface RatingAggregate {
    question_id: number;
    question_text: string;
    type: string;
    section_label?: string | null;
    rating_counts: Record<string, number>;
    average_rating: number | null;
}

export function EvaluationRatingSummary({
    aggregates,
    responsesCount,
    download,
}: {
    aggregates: RatingAggregate[];
    responsesCount: number;
    download: ReactNode;
}) {
    const ratings = aggregates.filter((question) => question.type === 'rating');
    if (ratings.length === 0) return null;

    return (
        <section
            className="space-y-3 rounded-xl border bg-card p-4"
            aria-labelledby="rating-summary-title"
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 id="rating-summary-title" className="font-semibold">
                        Rating summary by indicator
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {responsesCount} submitted evaluations. Each rating
                        column shows the number of students who selected that
                        score.
                    </p>
                </div>
                {download}
            </div>
            <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-sm">
                    <caption className="sr-only">
                        Number of responses for each rating from 5 to 1 per
                        evaluation indicator
                    </caption>
                    <thead>
                        <tr className="border-b text-left">
                            <th scope="col" className="p-3">
                                Indicator
                            </th>
                            {[5, 4, 3, 2, 1].map((score) => (
                                <th
                                    scope="col"
                                    key={score}
                                    className="p-3 text-center"
                                >
                                    {score}
                                </th>
                            ))}
                            <th scope="col" className="p-3 text-center">
                                Answered
                            </th>
                            <th scope="col" className="p-3 text-center">
                                Unanswered
                            </th>
                            <th scope="col" className="p-3 text-center">
                                Average
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {ratings.map((question) => {
                            const answered = [1, 2, 3, 4, 5].reduce(
                                (sum, score) =>
                                    sum + (question.rating_counts[score] ?? 0),
                                0,
                            );
                            return (
                                <tr
                                    key={question.question_id}
                                    className="border-b last:border-0"
                                >
                                    <th
                                        scope="row"
                                        className="min-w-64 p-3 text-left font-medium"
                                    >
                                        {question.section_label && (
                                            <span className="mb-1 block text-xs font-normal text-muted-foreground">
                                                {question.section_label}
                                            </span>
                                        )}
                                        {question.question_text}
                                    </th>
                                    {[5, 4, 3, 2, 1].map((score) => (
                                        <td
                                            key={score}
                                            className="p-3 text-center tabular-nums"
                                        >
                                            {question.rating_counts[score] ?? 0}
                                        </td>
                                    ))}
                                    <td className="p-3 text-center tabular-nums">
                                        {answered}
                                    </td>
                                    <td className="p-3 text-center tabular-nums">
                                        {Math.max(0, responsesCount - answered)}
                                    </td>
                                    <td className="p-3 text-center tabular-nums">
                                        {question.average_rating == null
                                            ? '—'
                                            : question.average_rating.toFixed(
                                                  1,
                                              )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            {responsesCount === 0 && (
                <p role="status" className="text-sm text-muted-foreground">
                    No evaluations submitted yet. Counts will appear as students
                    submit their evaluations.
                </p>
            )}
        </section>
    );
}
