import { ChevronDown, Download, FileSpreadsheet, FileText } from 'lucide-react';
import {
    exportMethod,
    exportPdf,
} from '@/actions/App/Http/Controllers/Organization/RegistrationResponseController';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function RegistrationDownloadMenu({ eventId }: { eventId: number }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm">
                    <Download className="size-4" />
                    Download
                    <ChevronDown className="size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="w-64 max-w-[calc(100vw-2rem)]"
            >
                <DropdownMenuLabel>Registration responses</DropdownMenuLabel>
                <DropdownMenuItem asChild>
                    <a
                        href={exportPdf.url(eventId)}
                        aria-label="Download registration responses PDF"
                    >
                        <FileText className="size-4" />
                        PDF
                    </a>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <a
                        href={exportMethod.url(eventId)}
                        aria-label="Download registration responses CSV"
                    >
                        <FileSpreadsheet className="size-4" />
                        CSV
                    </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <p className="px-2 py-1.5 text-xs text-muted-foreground">
                    Includes all registered and waitlisted respondents and their
                    answers.
                </p>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
