import { ChevronDown, Download } from 'lucide-react';

import {
    download,
    downloadPdf,
} from '@/actions/App/Http/Controllers/Organization/EvaluationController';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function EvaluationDownloadMenu({
    eventId,
    status,
    hasForm,
    responsesCount,
}: {
    eventId: number;
    status?: string;
    hasForm: boolean;
    responsesCount: number;
}) {
    if (!hasForm || (status !== 'completed' && responsesCount === 0)) {
        return null;
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline">
                    <Download className="size-4" />
                    Download
                    <ChevronDown className="size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="w-72 max-w-[calc(100vw-2rem)]"
            >
                <DropdownMenuGroup>
                    <DropdownMenuLabel>
                        Summary
                        <span className="mt-1 block text-xs font-normal whitespace-normal text-muted-foreground">
                            Combined results and anonymous feedback.
                        </span>
                    </DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                        <a
                            href={downloadPdf.url(eventId)}
                            aria-label="Download summary PDF"
                        >
                            PDF
                        </a>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                        <a
                            href={download.url(eventId, {
                                query: { summary: true },
                            })}
                            aria-label="Download summary CSV"
                        >
                            CSV
                        </a>
                    </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuLabel>
                        Individual responses
                        <span className="mt-1 block text-xs font-normal whitespace-normal text-muted-foreground">
                            Student details and their exact answers.
                        </span>
                    </DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                        <a
                            href={downloadPdf.url(eventId, {
                                query: { individual: true },
                            })}
                            aria-label="Download individual responses PDF"
                        >
                            PDF
                        </a>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                        <a
                            href={download.url(eventId)}
                            aria-label="Download individual responses CSV"
                        >
                            CSV
                        </a>
                    </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <p className="px-2 py-1.5 text-xs text-muted-foreground">
                    Includes all submitted evaluations for this event.
                </p>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
