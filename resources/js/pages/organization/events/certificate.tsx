import { Head, useForm, usePage } from '@inertiajs/react';
import { Award, Download, FileText, Trash2 } from 'lucide-react';

import { useEffect, useMemo, useState } from 'react';

import { edit as certificateEdit, exportBulkPdf, update as certificateUpdate } from '@/actions/App/Http/Controllers/Organization/CertificateTemplateController';

import { index as eventsIndex, show } from '@/actions/App/Http/Controllers/Organization/EventController';
import { CertificateFontControls } from '@/components/certificates/certificate-font-controls';


import { CERTIFICATE_SIZES, CertificatePreview } from '@/components/certificates/certificate-preview';
import InputError from '@/components/input-error';
import LastActorNote from '@/components/last-actor-note';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import type { BreadcrumbItem, EventResource } from '@/types';

interface CertificatePageProps {
    event: { data: EventResource };
    certificatesCount: number;
}

interface CertificateFormData {
    certificate_template: File | null;
    certificate_name_offset_y: number;
    certificate_name_offset_x: number;
    certificate_name_font_size: number;
    certificate_size: string;
    certificate_name_font_family: string;
    certificate_body_font_family: string;
    remove_template: boolean;
}

export default function CertificateTemplatePage({ event: eventProp, certificatesCount }: CertificatePageProps) {
    const { auth } = usePage().props as { auth?: { user?: { name?: string } } };
    const event = eventProp.data;
    const currentOrganizationName = event.organization?.name || auth?.user?.name || '';

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Events Management', href: eventsIndex.url() },
        { title: event.title, href: show.url(event.id) },
        { title: 'Certificate', href: certificateEdit.url(event.id) },
    ];

    const { data, setData, post, processing, errors } = useForm<CertificateFormData>({
        certificate_template: null,
        certificate_name_offset_y: event.certificate_name_offset_y ?? 48,
        certificate_name_offset_x: event.certificate_name_offset_x ?? 50,
        certificate_name_font_size: event.certificate_name_font_size ?? 48,
        certificate_size: event.certificate_size ?? 'a4_landscape',
        certificate_name_font_family: event.certificate_name_font_family ?? 'serif',
        certificate_body_font_family: event.certificate_body_font_family ?? 'serif',
        remove_template: false,
    });

    const [localPreview, setLocalPreview] = useState<string | null>(null);
    const [previewName, setPreviewName] = useState<string>('Juan Dela Cruz');

    useEffect(() => {
        if (!(data.certificate_template instanceof File)) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setLocalPreview(null);

            return;
        }

        const objectUrl = URL.createObjectURL(data.certificate_template);
        setLocalPreview(objectUrl);

        return () => URL.revokeObjectURL(objectUrl);
    }, [data.certificate_template]);

    const previewUrl = useMemo(() => {
        if (data.remove_template && !localPreview) {
            return null;
        }

        return localPreview ?? event.certificate_template ?? null;
    }, [data.remove_template, event.certificate_template, localPreview]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(certificateUpdate.url(event.id), { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${event.title} · Certificate`} />
            <EventWorkspaceLayout event={event}>
                <form onSubmit={submit} className="space-y-6">
                    <div>
                        <h3 className="text-lg font-semibold tracking-tight">Certificate template</h3>
                        <p className="text-sm text-muted-foreground">
                            Upload your certificate design (PNG or JPG). Print the event title on the image;
                            EventHub only fills the student name in the blank after they submit an evaluation.
                        </p>
                        <LastActorNote actor={event.last_actor} />
                    </div>

                    <div className="space-y-4 rounded-xl border border-border/70 bg-card p-4 md:p-5">
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="certificate_template">Background image</Label>
                                <span className="text-xs text-muted-foreground font-medium">Up to 25 MB (PNG, JPG)</span>
                            </div>
                            <Input
                                id="certificate_template"
                                type="file"
                                accept="image/png,image/jpeg"
                                onChange={(e) => {
                                    const file = e.target.files?.[0] ?? null;
                                    if (file && file.size > 25 * 1024 * 1024) {
                                        alert('The selected image exceeds 25 MB. Please upload a file smaller than 25 MB.');
                                        e.target.value = '';
                                        return;
                                    }
                                    setData('certificate_template', file);
                                    setData('remove_template', false);
                                }}
                            />
                            <p className="text-[11px] text-muted-foreground">
                                High-resolution templates supported up to 25 MB. Recommended: 1920×1080 or A4 at 300 DPI (3508×2480 px).
                            </p>
                            <InputError message={errors.certificate_template} />
                        </div>

                        {event.certificate_template && (
                            <label className="flex items-start gap-2 text-sm">
                                <Checkbox
                                    checked={data.remove_template}
                                    onCheckedChange={(checked) => {
                                        const remove = checked === true;
                                        setData('remove_template', remove);

                                        if (remove) {
                                            setData('certificate_template', null);
                                        }
                                    }}
                                    className="mt-0.5"
                                />
                                <span className="flex items-center gap-1 text-destructive hover:text-destructive/90">
                                    <Trash2 className="size-3.5" />
                                    Remove the current template (revert to default design)
                                </span>
                            </label>
                        )}

                        <CertificateFontControls nameFont={data.certificate_name_font_family} bodyFont={data.certificate_body_font_family} customTemplate={Boolean(previewUrl)} errors={errors} onChange={(field, value) => setData(field, value)} />
                            <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="certificate_size">Certificate Size & Format</Label>
                                <span className="text-xs font-semibold text-primary">
                                    {CERTIFICATE_SIZES.find((s) => s.id === data.certificate_size)?.short ?? 'A4 Landscape'}
                                </span>
                            </div>
                            <Select
                                value={data.certificate_size}
                                onValueChange={(val) => setData('certificate_size', val)}
                            >
                                <SelectTrigger id="certificate_size" className="w-full h-10 text-xs sm:text-sm bg-background">
                                    <SelectValue placeholder="Select certificate dimensions..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {CERTIFICATE_SIZES.map((size) => (
                                        <SelectItem key={size.id} value={size.id}>
                                            <div className="flex flex-col text-left py-1">
                                                <span className="font-semibold text-xs text-foreground">{size.label}</span>
                                                <span className="text-[10px] text-muted-foreground">{size.description}</span>
                                            </div>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-[11px] text-muted-foreground">
                                Sets printable paper dimensions for bulk PDF generation and preview aspect ratio.
                            </p>
                            <InputError message={errors.certificate_size} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="space-y-2">
                                <Label htmlFor="certificate_name_offset_y">
                                    Vertical position ({data.certificate_name_offset_y}% from top)
                                </Label>
                                <Input
                                    id="certificate_name_offset_y" disabled={!previewUrl}
                                    type="range"
                                    min={10}
                                    max={90}
                                    value={data.certificate_name_offset_y}
                                    onChange={(e) =>
                                        setData('certificate_name_offset_y', Number(e.target.value))
                                    }
                                />
                                <InputError message={errors.certificate_name_offset_y} />
                            </div>
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="certificate_name_offset_x">
                                        Horizontal position ({data.certificate_name_offset_x}% from left)
                                    </Label>
                                    <button
                                        type="button"
                                        onClick={() => setData('certificate_name_offset_x', 50)}
                                        className="text-[11px] text-muted-foreground hover:text-primary hover:underline cursor-pointer"
                                    >
                                        Center (50%)
                                    </button>
                                </div>
                                <Input
                                    id="certificate_name_offset_x" disabled={!previewUrl}
                                    type="range"
                                    min={10}
                                    max={90}
                                    value={data.certificate_name_offset_x}
                                    onChange={(e) =>
                                        setData('certificate_name_offset_x', Number(e.target.value))
                                    }
                                />
                                <InputError message={errors.certificate_name_offset_x} />
                            </div>
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="certificate_name_font_size">Base name font size</Label>
                                    <span className="text-xs text-muted-foreground">Auto single-line fit</span>
                                </div>
                                <Input
                                    id="certificate_name_font_size"
                                    type="number"
                                    min={16}
                                    max={96}
                                    value={data.certificate_name_font_size}
                                    onChange={(e) =>
                                        setData('certificate_name_font_size', Number(e.target.value))
                                    }
                                />
                                <p className="text-[11px] text-muted-foreground">
                                    Base size for normal names. Longer names automatically scale down to stay on a single line.
                                </p>
                                <InputError message={errors.certificate_name_font_size} />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-2 text-sm font-medium">
                                <Award className="size-4 text-primary" />
                                Live preview (Auto single-line fit)
                            </div>
                            <div className="flex items-center gap-2">
                                <Input
                                    value={previewName} maxLength={255}
                                    onChange={(e) => setPreviewName(e.target.value)}
                                    placeholder="Test student name..."
                                    className="h-8 w-48 text-xs sm:w-64"
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-8 text-xs"
                                    onClick={() =>
                                        setPreviewName(
                                            previewName === 'Juan Dela Cruz'
                                                ? 'Maria Bernadette Santos-Concepcion III'
                                                : 'Juan Dela Cruz',
                                        )
                                    }
                                >
                                    {previewName === 'Juan Dela Cruz' ? 'Test long name' : 'Reset'}
                                </Button>
                            </div>
                        </div>
                        <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
                            <CertificatePreview
                                eventId={event.id}
                                nameFont={data.certificate_name_font_family}
                                bodyFont={data.certificate_body_font_family}
                                templateUrl={previewUrl}
                                studentName={previewName || 'Student Name'}
                                offsetY={data.certificate_name_offset_y}
                                offsetX={data.certificate_name_offset_x}
                                fontSize={data.certificate_name_font_size}
                                certificateSize={data.certificate_size}
                                eventTitle={event.title}
                                organization={currentOrganizationName}
                            />
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <Button type="submit" disabled={processing}>
                            {processing ? 'Saving...' : 'Save template'}
                        </Button>
                    </div>
                </form>

                {certificatesCount > 0 && (
                    <div className="mt-6 rounded-xl border border-border/70 bg-card p-4 md:p-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="space-y-1">
                                <div className="flex items-center gap-2 text-sm font-medium">
                                    <FileText className="size-4" />
                                    Print-ready certificates
                                </div>
                                <p className="text-sm text-muted-foreground">
                                    {certificatesCount} certificate{certificatesCount !== 1 ? 's' : ''} issued — export as a
                                    single PDF to print for all evaluated students.
                                </p>
                            </div>
                            <Button asChild variant="outline" className="shrink-0">
                                <a href={exportBulkPdf.url(event.id)} download>
                                    <Download className="mr-2 size-4" />
                                    Export All Certificates (PDF)
                                </a>
                            </Button>
                        </div>
                    </div>
                )}
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
