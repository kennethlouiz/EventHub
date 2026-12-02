import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useId,
    useState,
} from 'react';
import type { ReactNode } from 'react';

import { CompetitionUpdatesStatus } from '@/components/competition/competition-updates-status';
import { useCompetitionUpdates } from '@/hooks/use-competition-updates';
import type { LiveSportScoreMessage } from '@/hooks/use-competition-updates';

const EditingContext = createContext<(id: string, blocked: boolean) => void>(
    () => {},
);

export function useCompetitionEditor(blocked: boolean) {
    const id = useId();
    const setEditing = useContext(EditingContext);
    useEffect(() => {
        setEditing(id, blocked);
        return () => setEditing(id, false);
    }, [id, blocked, setEditing]);
}

export function CompetitionLiveRegion({
    eventIds,
    only,
    blocked = false,
    onLiveScore,
    children,
}: {
    eventIds: number[];
    only: string[];
    blocked?: boolean;
    onLiveScore?: (message: LiveSportScoreMessage) => void;
    children: ReactNode;
}) {
    const [editors, setEditors] = useState<Set<string>>(() => new Set());
    const setEditing = useCallback((id: string, editing: boolean) => {
        setEditors((current) => {
            if (current.has(id) === editing) return current;
            const next = new Set(current);
            if (editing) next.add(id);
            else next.delete(id);
            return next;
        });
    }, []);
    const isEditing = blocked || editors.size > 0;
    const updates = useCompetitionUpdates({
        eventIds,
        only,
        blocked: isEditing,
        onLiveScore,
    });

    return (
        <EditingContext.Provider value={setEditing}>
            <CompetitionUpdatesStatus {...updates} blocked={isEditing} />
            {children}
        </EditingContext.Provider>
    );
}
