export type OtherAnswerDraft = { selected: boolean; text: string };
export type ChoiceAnswer = {
    selected_options: string[];
    other_selected: boolean;
    other_text: string | null;
};

/**
 * Serialize selected options and explicit Other text for StoreRegistrationRequest.
 *
 * Text is trimmed only when Other is selected; display labels are not option IDs.
 */
export function choiceAnswer(
    value: string | string[] | undefined,
    other?: OtherAnswerDraft,
): ChoiceAnswer {
    return {
        selected_options: Array.isArray(value) ? value : value ? [value] : [],
        other_selected: other?.selected ?? false,
        other_text: other?.selected ? other.text.trim() : null,
    };
}

export function otherAnswerError(other?: OtherAnswerDraft): string | undefined {
    if (
        other?.selected &&
        (!other.text.trim() || [...other.text.trim()].length > 1000)
    ) {
        return 'Please specify Other using 1 to 1,000 characters.';
    }
}
