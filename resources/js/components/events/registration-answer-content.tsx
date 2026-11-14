import { CheckCircle2 } from 'lucide-react';
import { registrationAnswerParts } from '@/lib/registration-responses';

export function RegistrationAnswerContent({
    answer,
    type,
}: {
    answer?: {
        answer_text: string | null;
        selected_options: string[];
        other_text?: string | null;
    };
    type: string;
}) {
    const { choices, otherText, text, hasAnswer } =
        registrationAnswerParts(answer);
    if (!hasAnswer)
        return (
            <p className="text-sm text-muted-foreground italic">
                No answer provided
            </p>
        );
    if (type === 'text')
        return (
            <p className="text-sm leading-7 break-words whitespace-pre-wrap">
                {text}
            </p>
        );
    return (
        <div className="space-y-3">
            {choices.length > 0 && (
                <ul className="space-y-2">
                    {choices.map((choice, index) => (
                        <li
                            key={index}
                            className="flex items-start gap-2.5 text-sm leading-6"
                        >
                            <CheckCircle2 className="mt-1 size-4 shrink-0 text-primary" />
                            <span className="min-w-0 break-words whitespace-pre-wrap">
                                {choice}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {otherText !== null && (
                <div className="rounded-r-lg border-l-2 border-primary/60 bg-primary/5 px-4 py-3">
                    <p className="mb-1.5 text-xs font-medium text-primary">
                        Other response
                    </p>
                    <p className="text-sm leading-7 break-words whitespace-pre-wrap">
                        {otherText}
                    </p>
                </div>
            )}
            {choices.length === 0 && otherText === null && (
                <p className="text-sm leading-7 break-words whitespace-pre-wrap">
                    {text}
                </p>
            )}
        </div>
    );
}
