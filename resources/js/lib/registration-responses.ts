export function registrationAnswerParts(answer?: {
    answer_text: string | null;
    selected_options: string[];
    other_text?: string | null;
}) {
    const otherText = answer?.other_text ?? null;
    const choices = [...(answer?.selected_options ?? [])];
    // The API appends a readable Other label after the regular choices.
    if (otherText !== null && choices.at(-1) === 'Other: ' + otherText) {
        choices.pop();
    }
    return {
        choices,
        otherText,
        text: answer?.answer_text ?? '',
        hasAnswer: Boolean(
            answer?.answer_text?.trim() || choices.length || otherText?.trim(),
        ),
    };
}

export function responsePercentage(count: number, total: number): number {
    return total > 0
        ? Math.min(100, Math.max(0, Math.round((count / total) * 100)))
        : 0;
}

export function registrationQuestionTypeLabel(type: string): string {
    const labels: Record<string, string> = {
        checkbox: 'Checkboxes',
        multiple_choice: 'Multiple choice',
        dropdown: 'Dropdown',
        text: 'Text',
    };
    return labels[type] ?? type;
}
