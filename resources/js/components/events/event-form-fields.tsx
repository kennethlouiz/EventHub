import { useMemo, useState } from 'react';

import { EventFormCulturalSection } from '@/components/events/event-form-cultural-section';
import { EventFormDepartmentSection } from '@/components/events/event-form-department-section';
import { EventFormSharedFields } from '@/components/events/event-form-shared-fields';
import { EventFormSportsSection } from '@/components/events/event-form-sports-section';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
    organizations,
    lockCategory = false,
    rescheduleOnly = false,
    isCreate = false,
    hideCustomEventSections = false,
    hideCompetitionType = false,
    eventId,
    initialBannerUrl,
}: EventFormFieldsProps) {
    const { visibleSections } = resolveFormContext(
        data.category,
        data.competition_kind,
    );
    const [organizationSearch, setOrganizationSearch] = useState('');
    const filteredOrganizations = useMemo(() => {
        const search = organizationSearch.trim().toLowerCase();

        return organizations.filter((organization) => {
            const isSelected = data.collaborator_ids.includes(organization.id);
            if (isSelected) {
                return true;
            }
            if (search === '') {
                return false;
            }

            return (
                organization.name.toLowerCase().includes(search) ||
                (organization.acronym &&
                    organization.acronym.toLowerCase().includes(search))
            );
        });
    }, [organizationSearch, organizations, data.collaborator_ids]);

    const toggleCollaborator = (organizationId: number, checked: boolean) => {
        setData(
            'collaborator_ids',
            checked
                ? [...data.collaborator_ids, organizationId]
                : data.collaborator_ids.filter((id) => id !== organizationId),
        );
    };

    return (
        <div className="grid gap-6">
            {!rescheduleOnly && organizations.length > 0 && (
                <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-4">
                    <div>
                        <Label htmlFor="organization-search">
                            Collaborating organizations
                        </Label>
                        <p className="text-sm text-muted-foreground">
                            Select other organizations that will help manage
                            this event.
                        </p>
                    </div>
                    <Input
                        id="organization-search"
                        value={organizationSearch}
                        onChange={(event) =>
                            setOrganizationSearch(event.target.value)
                        }
                        placeholder="Search organizations"
                    />
                    <div className="grid max-h-48 gap-2 overflow-y-auto">
                        {filteredOrganizations.map((organization) => (
                            <label
                                key={organization.id}
                                className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-muted"
                            >
                                <Checkbox
                                    checked={data.collaborator_ids.includes(
                                        organization.id,
                                    )}
                                    onCheckedChange={(checked) =>
                                        toggleCollaborator(
                                            organization.id,
                                            checked === true,
                                        )
                                    }
                                />
                                <span className="min-w-0 text-sm">
                                    <span className="block truncate font-medium">
                                        {organization.name}
                                    </span>
                                    {organization.acronym && (
                                        <span className="text-muted-foreground">
                                            {organization.acronym}
                                        </span>
                                    )}
                                </span>
                            </label>
                        ))}
                        {filteredOrganizations.length === 0 && (
                            <p className="py-3 text-center text-xs text-muted-foreground">
                                {organizationSearch.trim() === ''
                                    ? 'Type in the search box above to find organizations to add.'
                                    : 'No organizations match your search.'}
                            </p>
                        )}
                    </div>
                    {errors.collaborator_ids && (
                        <p className="text-sm text-destructive">
                            {errors.collaborator_ids}
                        </p>
                    )}
                </div>
            )}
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
                sportTypes={sportTypes}
                culturalTypes={culturalTypes}
                lockCategory={lockCategory}
                rescheduleOnly={rescheduleOnly}
                isCreate={isCreate}
                hideCompetitionType={hideCompetitionType}
                eventId={eventId}
                initialBannerUrl={initialBannerUrl}
            />

            {!rescheduleOnly && !hideCustomEventSections && visibleSections.includes('sports') && (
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

            {!rescheduleOnly && !hideCustomEventSections && visibleSections.includes('cultural') && (
                <EventFormCulturalSection
                    data={data}
                    setData={setData}
                    errors={errors}
                    culturalTypes={culturalTypes}
                    venues={venues}
                />
            )}

            {!rescheduleOnly && (
                <EventFormDepartmentSection
                    data={data}
                    setData={setData}
                    errors={errors}
                    departments={departments}
                />
            )}
        </div>
    );
}
