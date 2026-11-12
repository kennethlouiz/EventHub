import type {
    FaqItem,
    HelpAudience,
    HelpWorkflowStep,
    UserRole,
} from '../types';

export function helpAudienceForPage(
    role: UserRole,
    hasWorkspace: boolean,
    url: string,
    currentAudience?: unknown,
): HelpAudience {
    if (role !== 'student') return role;
    const pathname = url.split('?')[0];
    return hasWorkspace &&
        (pathname.startsWith('/organization/') ||
            (pathname === '/help' && currentAudience === 'officer'))
        ? 'officer'
        : 'student';
}

export function matchesHelpTopic(
    item: FaqItem | HelpWorkflowStep,
    query: string,
    category: string,
): boolean {
    if (category !== 'all' && item.category !== category) return false;
    const text =
        'question' in item
            ? [
                  item.category,
                  item.question,
                  item.answer,
                  ...item.steps,
                  item.tip,
                  item.action?.label,
              ]
            : [
                  item.category,
                  item.title,
                  item.prerequisite,
                  item.result,
                  item.action?.label,
              ];
    return text.join(' ').toLowerCase().includes(query.trim().toLowerCase());
}

export function filterHelpItems<T extends FaqItem | HelpWorkflowStep>(
    items: T[],
    query: string,
    category: string,
): T[] {
    return items.filter((item) => matchesHelpTopic(item, query, category));
}
