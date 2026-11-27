import { privacyPolicy } from '@/config/privacy-policy';

export function PrivacyPolicyContent({
    supportEmail,
}: {
    supportEmail: string;
}) {
    return (
        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground sm:text-base">
            <p>
                <strong className="text-foreground">
                    Welcome to EventHub.
                </strong>{' '}
                {privacyPolicy.introduction}
            </p>
            {privacyPolicy.sections.map((section, index) => (
                <section
                    key={section.id}
                    id={`privacy-${section.id}`}
                    className="scroll-mt-6 space-y-3"
                    aria-labelledby={`privacy-${section.id}-title`}
                >
                    <h2
                        id={`privacy-${section.id}-title`}
                        className="flex items-center gap-3 font-semibold text-foreground"
                    >
                        <span
                            aria-hidden="true"
                            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground"
                        >
                            {index + 1}
                        </span>
                        {section.title}
                    </h2>
                    <div className="space-y-3 sm:pl-10">
                        {section.paragraphs.map((paragraph) => (
                            <p key={paragraph}>{paragraph}</p>
                        ))}
                        {'items' in section && section.items && (
                            <ul className="list-disc space-y-2 pl-5">
                                {section.items.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        )}
                        {section.id === 'rights' && (
                            <a
                                href="https://privacy.gov.ph/data-subject-rights/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-primary underline underline-offset-4"
                            >
                                Read about your privacy rights (opens in a new
                                tab)
                            </a>
                        )}
                        {section.id === 'contact' && (
                            <p className="font-medium break-words text-foreground">
                                EventHub support:{' '}
                                <a
                                    href={`mailto:${supportEmail}`}
                                    className="text-primary underline underline-offset-4"
                                >
                                    {supportEmail}
                                </a>
                            </p>
                        )}
                    </div>
                </section>
            ))}
            <p className="rounded-xl border bg-muted/50 p-4 text-sm">
                {privacyPolicy.acknowledgment}
            </p>
        </div>
    );
}
