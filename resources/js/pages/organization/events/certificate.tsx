import { Head, useForm } from '@inertiajs/react';
import { Award, Download, FileText, Trash2 } from 'lucide-react';

import { useEffect, useMemo, useState } from 'react';

import { edit as certificateEdit, exportBulkPdf, update as certificateUpdate } from '@/actions/App/Http/Controllers/Organization/CertificateTemplateController';

import { index as eventsIndex, show } from '@/actions/App/Http/Controllers/Organization/EventController';


import { CertificatePreview } from '@/components/certificates/certificate-preview';
import InputError from '@/components/input-error';
import LastActorNote from '@/components/last-actor-note';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
    remove_template: boolean;
}

export default function CertificateTemplatePage({ event: eventProp, certificatesCount }: CertificatePageProps) {
    const event = eventProp.data;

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
                            <Label htmlFor="certificate_template">Background image</Label>
                            <Input
                                id="certificate_template"
                                type="file"
                                accept="image/png,image/jpeg"
                                onChange={(e) => {
                                    setData('certificate_template', e.target.files?.[0] ?? null);
                                    setData('remove_template', false);
                                }}
                            />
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
                                <span className="flex items-center gap-1">
                                    <Trash2 className="size-3.5" />
                                    Remove the current template
                                </span>
                            </label>
                        )}

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="space-y-2">
                                <Label htmlFor="certificate_name_offset_y">
                                    Vertical position ({data.certificate_name_offset_y}% from top)
                                </Label>
                                <Input
                                    id="certificate_name_offset_y"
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
                                    id="certificate_name_offset_x"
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
                                    <Label htmlFor="certificate_name_font_size">Base name size</Label>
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
                                <Award className="size-4" />
                                Live preview (Auto single-line fit)
                            </div>
                            <div className="flex items-center gap-2">
                                <Input
                                    value={previewName}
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
                        <div className="overflow-hidden rounded-xl border">
                            <CertificatePreview
                                templateUrl={previewUrl}
                                studentName={previewName || 'Student Name'}
                                offsetY={data.certificate_name_offset_y}
                                offsetX={data.certificate_name_offset_x}
                                fontSize={data.certificate_name_font_size}
                                eventTitle={event.title}
                                organization={event.organization?.name ?? 'Your organization'}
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
