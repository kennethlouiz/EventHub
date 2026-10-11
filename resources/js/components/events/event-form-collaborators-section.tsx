import { Search, Users, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import type { EventFormData } from '@/lib/event-form-sections';
import { cn } from '@/lib/utils';
import type { OrganizationSummary } from '@/types';

interface EventFormCollaboratorsSectionProps {
    data: EventFormData;
    setData: (
        key: keyof EventFormData,
        value: EventFormData[keyof EventFormData],
    ) => void;
    errors: Partial<Record<keyof EventFormData, string>>;
    organizations: OrganizationSummary[];
    disabled?: boolean;
}

export function EventFormCollaboratorsSection({
    data,
    setData,
    errors,
    organizations = [],
    disabled = false,
}: EventFormCollaboratorsSectionProps) {
    const [hasCollaborators, setHasCollaborators] = useState(
        (data.collaborator_ids?.length ?? 0) > 0,
    );
    const [search, setSearch] = useState('');

    useEffect(() => {
        if ((data.collaborator_ids?.length ?? 0) > 0 && !hasCollaborators) {
            setHasCollaborators(true);
        }
    }, [data.collaborator_ids, hasCollaborators]);

    const handleToggle = (enabled: boolean) => {
        if (disabled) return;
        setHasCollaborators(enabled);
        if (!enabled) {
            setData('collaborator_ids', []);
            setSearch('');
        }
    };

    const toggleCollaborator = (organizationId: number, checked: boolean) => {
        if (disabled) return;
        const current = data.collaborator_ids || [];
        const next = checked
            ? [...current, organizationId]
            : current.filter((id) => id !== organizationId);
        setData('collaborator_ids', next);
    };

    const filteredOrganizations = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) {
            return organizations;
        }

        return organizations.filter((org) => {
            return (
                org.name.toLowerCase().includes(query) ||
                (org.acronym && org.acronym.toLowerCase().includes(query))
            );
        });
    }, [organizations, search]);

    const selectedOrganizations = useMemo(() => {
        const ids = new Set(data.collaborator_ids || []);
        return organizations.filter((org) => ids.has(org.id));
    }, [organizations, data.collaborator_ids]);

    if (organizations.length === 0) {
        return null;
    }

    return (
        <div className="rounded-xl border border-border/80 bg-card p-5 md:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Users className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-semibold text-foreground">
                                Collaborating Organizations
                            </h3>
                            {data.collaborator_ids?.length > 0 && (
                                <Badge variant="secondary" className="text-xs font-semibold">
                                    {data.collaborator_ids.length} selected
                                </Badge>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Co-host with other student organizations to jointly manage this event.
                        </p>
                    </div>
                </div>

                {/* The Toggle Switch */}
                <button
                    type="button"
                    role="switch"
                    aria-checked={hasCollaborators}
                    disabled={disabled}
                    onClick={() => handleToggle(!hasCollaborators)}
                    className={cn(
                        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
                        hasCollaborators ? 'bg-primary' : 'bg-muted',
                    )}
                >
                    <span
                        className={cn(
                            'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-background shadow-md ring-0 transition duration-200 ease-in-out',
                            hasCollaborators ? 'translate-x-5' : 'translate-x-0',
                        )}
                    />
                </button>
            </div>

            {hasCollaborators && (
                <div className="space-y-3.5 pt-3 border-t border-border/60">
                    {/* Selected Organizations Chips */}
                    {selectedOrganizations.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/60 bg-muted/20 p-2.5">
                            <span className="text-xs font-medium text-muted-foreground mr-1">Co-hosts:</span>
                            {selectedOrganizations.map((org) => (
                                <Badge
                                    key={org.id}
                                    variant="secondary"
                                    className="gap-1.5 py-1 pl-2.5 pr-1.5 text-xs font-medium"
                                >
                                    <span>{org.name}</span>
                                    {org.acronym && (
                                        <span className="text-muted-foreground">({org.acronym})</span>
                                    )}
                                    <button
                                        type="button"
                                        disabled={disabled}
                                        onClick={() => toggleCollaborator(org.id, false)}
                                        className="rounded-full hover:bg-muted p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                </Badge>
                            ))}
                            <button
                                type="button"
                                disabled={disabled}
                                onClick={() => setData('collaborator_ids', [])}
                                className="ml-auto text-xs text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                            >
                                Clear all
                            </button>
                        </div>
                    )}

                    {/* Search Input */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by organization name or acronym..."
                            disabled={disabled}
                            className="pl-9 h-10"
                        />
                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>

                    {/* Organizations Checkable List */}
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-border/80 divide-y divide-border/50 bg-background">
                        {filteredOrganizations.map((org) => {
                            const isSelected = (data.collaborator_ids || []).includes(org.id);
                            return (
                                <label
                                    key={org.id}
                                    className={cn(
                                        'flex items-center gap-3 px-3.5 py-2.5 cursor-pointer transition-colors hover:bg-muted/30',
                                        isSelected && 'bg-primary/5',
                                    )}
                                >
                                    <Checkbox
                                        checked={isSelected}
                                        disabled={disabled}
                                        onCheckedChange={(checked) =>
                                            toggleCollaborator(org.id, checked === true)
                                        }
                                    />
                                    <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                                        <span className="text-sm font-medium text-foreground truncate">
                                            {org.name}
                                        </span>
                                        {org.acronym && (
                                            <Badge variant="outline" className="text-[10px] shrink-0 font-normal">
                                                {org.acronym}
                                            </Badge>
                                        )}
                                    </div>
                                </label>
                            );
                        })}

                        {filteredOrganizations.length === 0 && (
                            <div className="py-6 text-center text-xs text-muted-foreground">
                                No organizations match "{search}".
                            </div>
                        )}
                    </div>

                    {errors.collaborator_ids && (
                        <p className="text-xs font-medium text-destructive">
                            {errors.collaborator_ids}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
