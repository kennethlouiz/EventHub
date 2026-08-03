import { EventFormCulturalSection } from '@/components/events/event-form-cultural-section';
import { EventFormDepartmentSection } from '@/components/events/event-form-department-section';
import { EventFormSharedFields } from '@/components/events/event-form-shared-fields';
import { EventFormSportsSection } from '@/components/events/event-form-sports-section';
import type { EventFormData } from '@/lib/event-form-sections';
import { resolveFormContext } from '@/lib/event-form-sections';

export type { EventFormData } from '@/lib/event-form-sections';

interface EventFormFieldsProps {
    data: EventFormData;
    setData: (key: keyof EventFormData, value: EventFormData[keyof EventFormData]) => void;
    setDataMany: (patch: Partial<EventFormData>) => void;
    errors: Partial<Record<keyof EventFormData, string>>;
    categories: string[];
    statuses: string[];
    sportTypes: string[];
    culturalTypes: string[];
    competitionKinds: string[];
    competitionKindLabels: Record<string, string>;
    bracketFormats: string[];
    bracketFormatLabels: Record<string, string>;
    departments: Array<{ code: string; label: string }>;
    venues: string[];
    lockCategory?: boolean;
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
    competitionKinds,
    competitionKindLabels,
    bracketFormats,
    bracketFormatLabels,
    departments,
    venues,
    lockCategory = false,
}: EventFormFieldsProps) {
    const { visibleSections } = resolveFormContext(data.category, data.competition_kind);

    return (
        <div className="grid gap-6">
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
                sportTypes={sportTypes}
                culturalTypes={culturalTypes}
                lockCategory={lockCategory}
            />

            {visibleSections.includes('sports') && (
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

            {visibleSections.includes('cultural') && (
                <EventFormCulturalSection
                    data={data}
                    setData={setData}
                    errors={errors}
                    culturalTypes={culturalTypes}
                    venues={venues}
                />
            )}

            <EventFormDepartmentSection
                data={data}
                setData={setData}
                errors={errors}
                departments={departments}
            />
        </div>
    );
}
