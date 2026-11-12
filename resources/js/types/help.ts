import type { OfficerWorkspace, UserRole } from './auth';

export type HelpAudience = UserRole | 'officer';

export type HelpAction = {
    label: string;
    route: string;
    href: string;
};

export type FaqItem = {
    id: string;
    category: string;
    question: string;
    answer: string;
    steps: string[];
    tip: string | null;
    action: HelpAction | null;
};

export type HelpWorkflowStep = {
    id: string;
    number: number;
    category: string;
    title: string;
    prerequisite: string;
    result: string;
    topic_id: string;
    action: HelpAction | null;
};

export type HelpTopic = { id: string; label: string; count: number };

export type HelpPageProps = {
    role: UserRole;
    audience: HelpAudience;
    available_audiences: HelpAudience[];
    workspace: OfficerWorkspace | null;
    title: string;
    description: string;
    faqs: FaqItem[];
    workflows: HelpWorkflowStep[];
    quick_topics: HelpTopic[];
    support_email: string | null;
};
