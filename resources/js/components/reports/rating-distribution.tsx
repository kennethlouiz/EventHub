export function RatingDistribution({
    distribution,
}: {
    distribution: Record<string, number>;
}) {
    const total = Object.values(distribution).reduce(
        (sum, value) => sum + value,
        0,
    );

    if (total === 0) {
        return <span className="text-xs text-muted-foreground">—</span>;
    }

    return (
        <div
            className="flex h-3 w-full overflow-hidden rounded-full"
            role="img"
            aria-label="Rating distribution from 1 to 5 stars"
        >
            {[5, 4, 3, 2, 1].map((star) => {
                const count = distribution[String(star)] ?? 0;

                if (count === 0) {
                    return null;
                }

                return (
                    <div
                        key={star}
                        title={`${star}★: ${count}`}
                        style={{
                            width: `${(count / total) * 100}%`,
                            background: `color-mix(in oklab, var(--primary) ${star * 14 + 24}%, var(--muted))`,
                        }}
                    />
                );
            })}
        </div>
    );
}
