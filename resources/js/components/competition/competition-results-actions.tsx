import { Link } from '@inertiajs/react';
import { Share2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

export function CompetitionResultsActions({ url }: { url?: string | null }) {
    if (!url) {
        return null;
    }

    async function copyResultsLink(resultsUrl: string) {
        try {
            await navigator.clipboard.writeText(resultsUrl);
            toast.success('Results link copied to clipboard.');
        } catch {
            toast.info(resultsUrl);
        }
    }

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
                <Link href={url}>View Results</Link>
            </Button>
            <Button
                variant="outline"
                size="sm"
                onClick={() => void copyResultsLink(url)}
            >
                <Share2 className="size-4" aria-hidden="true" />
                Copy Results Link
            </Button>
        </div>
    );
}
