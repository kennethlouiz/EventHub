import type { KeyboardEvent } from 'react';

export function scrollToResults(getTarget: () => HTMLElement | null): void {
    if (typeof window === 'undefined') return;

    window.requestAnimationFrame(() => {
        getTarget()?.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                .matches
                ? 'instant'
                : 'smooth',
            block: 'start',
        });
    });
}

export function activateFilterCard(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.currentTarget.click();
    }
}
