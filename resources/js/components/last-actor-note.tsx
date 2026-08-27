import type { LastActor } from '@/types';

export default function LastActorNote({
    actor,
    action = 'Edited',
    className = 'text-xs text-muted-foreground',
}: {
    actor?: LastActor | null;
    action?: string;
    className?: string;
}) {
    if (!actor?.name) {
        return null;
    }

    return (
        <p className={className}>
            {action} by {actor.name}
        </p>
    );
}
