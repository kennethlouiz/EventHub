import type {
    EvaluationQuestionResource,
    FormSectionResource,
    RegistrationQuestionResource,
} from '@/types';

export type FormQuestion =
    | RegistrationQuestionResource
    | EvaluationQuestionResource;
export type QuestionType = FormQuestion['type'];

/** key is a client identity; id is null until the section has been persisted. */
export type SectionDraft = {
    key: string;
    id: number | null;
    title: string;
    description: string;
};

export type QuestionDraft = {
    key: string;
    id: number | null;
    section_key: string | null;
    question_text: string;
    type: QuestionType;
    options: string[];
    is_required: boolean;
    allows_other?: boolean;
};

export function hasQuestionOptions(type: QuestionType): boolean {
    return ['multiple_choice', 'dropdown', 'checkbox'].includes(type);
}

/** Place unsectioned questions first, then section order, preserving order within each group. */
export function orderQuestions(
    questions: QuestionDraft[],
    sections: SectionDraft[],
): QuestionDraft[] {
    return [null, ...sections.map((section) => section.key)].flatMap(
        (sectionKey) =>
            questions.filter((question) => question.section_key === sectionKey),
    );
}

/**
 * Translate server definitions to editable drafts while reusing prior UI keys.
 *
 * Existing database IDs anchor identity; index fallback supports unsaved entries.
 * section_key references a draft key, not the persisted section_id.
 */
export function formDrafts(
    questions: FormQuestion[],
    sections: FormSectionResource[],
    previous?: { questions: QuestionDraft[]; sections: SectionDraft[] },
) {
    const sectionDrafts: SectionDraft[] = sections.map((section, index) => ({
        key:
            previous?.sections.find((item) => item.id === section.id)?.key ??
            previous?.sections[index]?.key ??
            `section-${section.id}`,
        id: section.id,
        title: section.title,
        description: section.description ?? '',
    }));
    const questionDrafts: QuestionDraft[] = questions.map(
        (question, index) => ({
            key:
                previous?.questions.find((item) => item.id === question.id)
                    ?.key ??
                previous?.questions[index]?.key ??
                `question-${question.id}`,
            id: question.id,
            section_key:
                sectionDrafts.find(
                    (section) => section.id === question.section_id,
                )?.key ?? null,
            question_text: question.question_text,
            type: question.type,
            options:
                hasQuestionOptions(question.type) && question.options.length > 0
                    ? question.options
                    : ['', ''],
            is_required: question.is_required,
            allows_other:
                'allows_other' in question
                    ? (question.allows_other ?? false)
                    : false,
        }),
    );
    return {
        sections: sectionDrafts,
        questions: orderQuestions(questionDrafts, sectionDrafts),
    };
}
