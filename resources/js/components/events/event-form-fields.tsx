import { EventFormCulturalSection } from '@/components/events/event-form-cultural-section';
import { EventFormCustomCategoriesSection } from '@/components/events/event-form-custom-categories-section';
import { EventFormSharedFields } from '@/components/events/event-form-shared-fields';
import { EventFormSportsSection } from '@/components/events/event-form-sports-section';
import { useOfficerAccess } from '@/hooks/use-officer-access';
import type { EventFormCulturalEntry } from '@/lib/event-form-sections';
import type { EventFormData } from '@/lib/event-form-sections';
import { resolveFormContext } from '@/lib/event-form-sections';
import type { OrganizationSummary } from '@/types';

export type { EventFormData } from '@/lib/event-form-sections';

interface EventFormFieldsProps {
    data: EventFormData;
    setData: (
        key: keyof EventFormData,
        value: EventFormData[keyof EventFormData],
    ) => void;
    setDataMany: (patch: Partial<EventFormData>) => void;
    errors: Partial<Record<keyof EventFormData, string>>;
    categories: string[];
    statuses: string[];
    sportTypes: string[];
    culturalTypes: string[];
    culturalDefaults?: Record<string, Partial<EventFormCulturalEntry>>;
    competitionKinds: string[];
    competitionKindLabels: Record<string, string>;
    bracketFormats: string[];
    bracketFormatLabels: Record<string, string>;
    departments: Array<{ code: string; label: string }>;
    venues: string[];
    organizations: OrganizationSummary[];
    lockCategory?: boolean;
    rescheduleOnly?: boolean;
    isCreate?: boolean;
    hideCustomEventSections?: boolean;
    hideCompetitionType?: boolean;
    eventId?: number;
    initialBannerUrl?: string | null;
    verificationStatus?: 'not_submitted' | 'pending' | 'for_revision' | 'verified' | 'rejected';
    verificationRemarks?: string | null;
    hasProposal?: boolean;
}

export function EventFormFields({
    data,
    setData,
    setDataMany,
    errors,
    categories,
    statuses,
    sportTypes,
    culturalTypes,
    culturalDefaults = {},
    competitionKinds,
    competitionKindLabels,
    bracketFormats,
    bracketFormatLabels,
    departments,
    venues,
    organizations,
    lockCategory = false,
    rescheduleOnly = false,
    isCreate = false,
    hideCustomEventSections = false,
    hideCompetitionType = false,
    eventId,
    initialBannerUrl,
    verificationStatus,
    verificationRemarks,
    hasProposal,
}: EventFormFieldsProps) {
    const { visibleSections } = resolveFormContext(
        data.category,
        data.competition_kind,
    );

    const { can } = useOfficerAccess();
    return (
        <div className="grid gap-6">
            <fieldset
                className="contents"
                disabled={!isCreate && !can('events')}
            >
                <EventFormSharedFields
                    data={data}
                    setData={setData}
                    setDataMany={setDataMany}
                    errors={errors}
                    categories={categories}
                    statuses={statuses}
                    competitionKinds={competitionKinds}
                    competitionKindLabels={competitionKindLabels}
                    venues={venues}
                    departments={departments}
                    organizations={organizations}
                    sportTypes={sportTypes}
                    culturalTypes={culturalTypes}
                    lockCategory={lockCategory}
                    rescheduleOnly={rescheduleOnly}
                    isCreate={isCreate}
                    hideCompetitionType={hideCompetitionType}
                    eventId={eventId}
                    initialBannerUrl={initialBannerUrl}
                    verificationStatus={verificationStatus}
                    verificationRemarks={verificationRemarks}
                    hasProposal={hasProposal}
                />
            </fieldset>
            <fieldset
                className="contents"
                disabled={!isCreate && !can('sports')}
            >
                {!rescheduleOnly &&
                    !hideCustomEventSections &&
                    visibleSections.includes('sports') && (
                        <EventFormSportsSection
                            data={data}
                            setData={setData}
                            errors={errors}
                            sportTypes={sportTypes}
                            bracketFormats={bracketFormats}
                            bracketFormatLabels={bracketFormatLabels}
                            venues={venues}
                        />
                    )}

                {!rescheduleOnly &&
                    !hideCustomEventSections &&
                    visibleSections.includes('cultural') && (
                        <EventFormCulturalSection
                            defaults={culturalDefaults}
                            data={data}
                            setData={setData}
                            errors={errors}
                            culturalTypes={culturalTypes}
                            venues={venues}
                        />
                    )}

                {!rescheduleOnly &&
                    !hideCustomEventSections &&
                    visibleSections.includes('custom') && (
                        <EventFormCustomCategoriesSection
                            eventId={eventId}
                            data={data}
                            setData={setData}
                            errors={errors}
                            venues={venues}
                        />
                    )}
            </fieldset>
        </div>
    );
}
