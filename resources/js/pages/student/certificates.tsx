import { Head, Link } from '@inertiajs/react';
import { Award, Calendar, ChevronRight, Download, ExternalLink, FileText, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { index as studentEvents } from '@/actions/App/Http/Controllers/Student/EventController';
import { CertificatePreview, downloadCertificatePng } from '@/components/certificates/certificate-preview';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, CertificateResource } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Certificates', href: '/student/certificates' },
];

interface CertificatesPageProps {
    certificates: { data: CertificateResource[] };
    studentName: string;
}

function formatDate(value: string | null): string {
    if (!value) {
        return '—';
    }

    return new Date(value).toLocaleDateString([], {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });
}

export default function Certificates({ certificates, studentName }: CertificatesPageProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selected, setSelected] = useState<CertificateResource | null>(null);

    const filteredCertificates = useMemo(() => {
        const items = certificates.data ?? [];
        const query = searchQuery.trim().toLowerCase();

        if (query === '') {
            return items;
        }

        return items.filter(
            (cert) =>
                (cert.event_title ?? '').toLowerCase().includes(query) ||
                (cert.organization ?? '').toLowerCase().includes(query),
        );
    }, [certificates.data, searchQuery]);

    const download = (cert: CertificateResource) => {
        downloadCertificatePng({
            templateUrl: cert.template_url,
            studentName: cert.student_name ?? studentName,
            offsetY: cert.name_offset_y,
            offsetX: cert.name_offset_x,
            fontSize: cert.name_font_size,
            certificateSize: cert.certificate_size,
            eventTitle: cert.event_title,
            organization: cert.organization,
            dateLabel: formatDate(cert.issued_at),
            credentialId: cert.certificate_code,
            fileName: `${cert.certificate_code}.png`,
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Certificates" />

            <div className="mx-auto w-full max-w-7xl space-y-8 p-4 md:p-8">
                <div className="flex flex-col justify-between gap-4 border-b border-border pb-8 md:flex-row md:items-end">
                    <div className="space-y-2">
                        <h2 className="text-3xl font-bold tracking-tight">E-Certificates</h2>
                        <p className="text-muted-foreground">
                            Certificates appear after you complete an event evaluation.
                        </p>
                    </div>
                    <div className="relative w-full md:w-72">
                        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search certificates..."
                            className="pl-9"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                {filteredCertificates.length > 0 ? (
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredCertificates.map((cert) => (
                            <Card
                                key={cert.id}
                                className="group overflow-hidden border-border transition-all hover:shadow-lg"
                            >
                                <CardHeader className="relative border-b border-primary/10 bg-primary/5 pb-6">
                                    <div className="mb-2 w-fit rounded-full bg-background p-3 shadow-sm transition-transform group-hover:scale-110">
                                        <Award className="h-8 w-8 text-primary" />
                                    </div>
                                    <CardTitle className="line-clamp-2 text-xl">
                                        {cert.event_title}
                                    </CardTitle>
                                    <CardDescription className="font-medium text-primary">
                                        {cert.organization ?? 'Organization'}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4 pt-6">
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div className="space-y-1">
                                            <p className="text-muted-foreground text-xs font-bold uppercase">
                                                Issued on
                                            </p>
                                            <div className="flex items-center gap-1 font-medium">
                                                <Calendar className="h-3 w-3" />
                                                {formatDate(cert.issued_at)}
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-muted-foreground text-xs font-bold uppercase">
                                                Category
                                            </p>
                                            <p className="font-medium">{cert.category_label ?? cert.category ?? '—'}</p>
                                        </div>
                                    </div>
                                    <p className="font-mono text-[10px] text-muted-foreground">
                                        ID: {cert.certificate_code}
                                    </p>
                                </CardContent>
                                <CardFooter className="flex gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="flex-1"
                                        onClick={() => setSelected(cert)}
                                    >
                                        <ExternalLink className="mr-2 h-4 w-4" /> Preview
                                    </Button>
                                    <Button size="sm" className="flex-1" onClick={() => download(cert)}>
                                        <Download className="mr-2 h-4 w-4" /> PNG
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                        <div className="bg-muted mb-4 rounded-full p-6">
                            <FileText className="text-muted-foreground/50 h-12 w-12" />
                        </div>
                        <h3 className="text-xl font-semibold">No certificates found</h3>
                        <p className="text-muted-foreground mt-2 mb-6 max-w-sm">
                            Complete an event evaluation to earn your certificate.
                        </p>
                        <Button asChild>
                            <Link href={studentEvents.url()} className="flex items-center">
                                Browse Events <ChevronRight className="ml-2 h-4 w-4" />
                            </Link>
                        </Button>
                    </div>
                )}
            </div>

            <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
                <DialogContent className="overflow-hidden p-0 sm:max-w-4xl">
                    <DialogHeader className="sr-only">
                        <DialogTitle>{selected?.event_title ?? 'Certificate'}</DialogTitle>
                    </DialogHeader>
                    {selected && (
                        <div className="p-2 sm:p-4 bg-muted/20">
                            <CertificatePreview
                                templateUrl={selected.template_url}
                                studentName={selected.student_name ?? studentName}
                                offsetY={selected.name_offset_y}
                                offsetX={selected.name_offset_x}
                                fontSize={selected.name_font_size}
                                certificateSize={selected.certificate_size}
                                eventTitle={selected.event_title}
                                organization={selected.organization}
                                dateLabel={formatDate(selected.issued_at)}
                                credentialId={selected.certificate_code}
                            />
                        </div>
                    )}
                    <div className="flex justify-between gap-4 border-t bg-background p-4">
                        <Button variant="outline" onClick={() => setSelected(null)}>
                            Close
                        </Button>
                        {selected && (
                            <Button onClick={() => download(selected)}>
                                <Download className="mr-2 h-4 w-4" /> Download PNG
                            </Button>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
