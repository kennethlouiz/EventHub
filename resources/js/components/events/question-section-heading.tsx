import type { FormSectionResource } from '@/types';

export function QuestionSectionHeading({
    sectionId,
    previousSectionId,
    sections = [],
}: {
    sectionId?: number | null;
    previousSectionId?: number | null;
    sections?: FormSectionResource[];
}) {
    if (sectionId == null || sectionId === previousSectionId) return null;
    const section = sections.find((item) => item.id === sectionId);
    if (!section) return null;

    return (
        <div className="space-y-1 border-l-4 border-primary py-1 pl-3 first:mt-0">
            <h4 className="font-semibold break-words text-foreground">{section.title}</h4>
            {section.description && (
                <p className="text-sm whitespace-pre-wrap break-words text-muted-foreground">{section.description}</p>
            )}
        </div>
    );
}
