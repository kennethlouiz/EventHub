export interface EventSectionLink {
    title: string;
    href: string;
    isActive: boolean;
    restricted: boolean;
}

export function eventWorkspaceSections({
    currentUrl,
    status,
    urls,
    access,
}: {
    currentUrl: string;
    status: string;
    urls: {
        registrationForm: string;
        registrationResponses: string;
        evaluationForm: string;
        evaluationResponses: string;
    };
    access: {
        registrationForm: boolean;
        registrationResponses: boolean;
        evaluation: boolean;
    };
}) {
    const path = (url: string) =>
        new URL(url, 'https://eventhub.local').pathname;
    const active = (href: string) => path(currentUrl) === path(href);
    const registrationActive =
        active(urls.registrationForm) || active(urls.registrationResponses);
    const evaluationActive =
        active(urls.evaluationForm) || active(urls.evaluationResponses);
    const evaluationAvailable = ['published', 'ongoing', 'completed'].includes(
        status,
    );
    const link = (
        title: string,
        href: string,
        allowed: boolean,
    ): EventSectionLink => ({
        title,
        href,
        isActive: active(href),
        restricted: !allowed,
    });
    const registration: EventSectionLink = {
        ...link(
            'Registration',
            access.registrationForm || !access.registrationResponses
                ? urls.registrationForm
                : urls.registrationResponses,
            access.registrationForm || access.registrationResponses,
        ),
        isActive: registrationActive,
    };
    const evaluation: EventSectionLink = {
        ...link('Evaluation', urls.evaluationForm, access.evaluation),
        isActive: evaluationActive,
    };
    const section = registrationActive
        ? 'Registration'
        : evaluationActive && evaluationAvailable
          ? 'Evaluation'
          : null;
    const innerLinks =
        section === 'Registration'
            ? [
                  link('Form', urls.registrationForm, access.registrationForm),
                  link(
                      'Responses',
                      urls.registrationResponses,
                      access.registrationResponses,
                  ),
              ]
            : section === 'Evaluation'
              ? [
                    link('Form', urls.evaluationForm, access.evaluation),
                    link(
                        'Responses',
                        urls.evaluationResponses,
                        access.evaluation,
                    ),
                ]
              : [];
    return { registration, evaluation, section, innerLinks };
}
