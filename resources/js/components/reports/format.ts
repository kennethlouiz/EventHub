export function pct(value: number | null | undefined): string {
    if (value === null || value === undefined || Number.isNaN(value)) {
        return '0%';
    }

    return `${Math.round(value * 10) / 10}%`;
}

export function num(value: number | null | undefined): string {
    return value === null || value === undefined || Number.isNaN(value)
        ? '0'
        : String(value);
}

export function fmtDate(iso: string | null): string {
    if (!iso) {
        return 'TBA';
    }

    const parsed = new Date(iso);

    return Number.isNaN(parsed.getTime())
        ? 'TBA'
        : parsed.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
          });
}

export function fmtDateTime(iso: string | null): string {
    if (!iso) {
        return 'TBA';
    }

    const parsed = new Date(iso);

    return Number.isNaN(parsed.getTime())
        ? 'TBA'
        : parsed.toLocaleString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
          });
}

export function truncate(text: string, length: number): string {
    return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

export const CHART_TOOLTIP_STYLE = {
    backgroundColor: 'var(--popover)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    color: 'var(--popover-foreground)',
    fontSize: 12,
} as const;

export const STATUS_META: Record<string, { label: string; color: string }> = {
    registered: { label: 'Confirmed', color: '#34d399' },
    waitlisted: { label: 'Pending', color: '#fbbf24' },
    cancelled: { label: 'Cancelled', color: '#f87171' },
};
