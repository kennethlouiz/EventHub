import { GraduationCap } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { EventResource } from '@/types';

export function EventEligibility({ event }: { event: EventResource }) {
    if (event.is_open_to_all_departments !== false) {
        return (
            <p className="text-sm text-muted-foreground">
                Open to all departments and programs
            </p>
        );
    }

    const departments = event.eligibility_departments ?? [];
    if (departments.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                Contact the organizer for eligibility details.
            </p>
        );
    }

    return (
        <ul className="divide-y divide-border/70">
            {departments.map((department) => (
                <li
                    key={department.code}
                    className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                >
                    <Badge
                        variant="outline"
                        className="mt-0.5 shrink-0 border-primary/25 bg-primary/10 text-primary"
                    >
                        {department.code}
                    </Badge>
                    <div className="min-w-0 space-y-1.5">
                        <p className="text-sm leading-relaxed font-medium break-words">
                            {department.label}
                        </p>
                        {department.programs.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                                All programs
                            </p>
                        ) : (
                            <div className="space-y-1">
                                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <GraduationCap className="size-3.5 shrink-0" />
                                    Eligible programs
                                </p>
                                <ul className="space-y-1 text-xs leading-relaxed text-muted-foreground">
                                    {department.programs.map((program) => (
                                        <li
                                            key={program.code}
                                            className="break-words"
                                        >
                                            {program.name} ({program.code})
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                </li>
            ))}
        </ul>
    );
}
