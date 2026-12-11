import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Award,
    Calendar,
    CheckCircle2,
    Clock,
    Download,
    FileText,
    MapPin,
    Search,
    Sparkles,
    Trash2,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import {
    exportBulkPdf,
    update as certificateUpdate,
} from '@/actions/App/Http/Controllers/Organization/CertificateTemplateController';
import { CertificateFontControls } from '@/components/certificates/certificate-font-controls';
import { CERTIFICATE_SIZES, CertificatePreview } from '@/components/certificates/certificate-preview';
import InputError from '@/components/input-error';
import LastActorNote from '@/components/last-actor-note';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
import { isEventCompleted } from '@/lib/event-registration';
import type { BreadcrumbItem, EventResource } from '@/types';

interface CertificateEventOption {
    id: number;
    title: string;
    status: string;
    start_datetime?: string | null;
    end_datetime?: string | null;
    category?: string | null;
    competition_kind?: string | null;
    venue?: string | null;
    certificate_template?: string | null;
    certificate_size?: string | null;
    has_custom_template?: boolean;
    certificates_count?: number;
    registered_count?: number;
    attendances_count?: number;
    has_concluded?: boolean;
}

interface CertificatesPageProps {
    events: CertificateEventOption[];
    selectedEventId: number | null;
    selectedEvent: EventResource | null;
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
    redirect_to?: string;
}

function formatEventDate(start?: string | null, end?: string | null): string {
    if (!start) {
        return 'Schedule TBA';
    }

    const startDate = new Date(start);
    const dateStr = startDate.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
    const timeStr = startDate.toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
    });

    if (!end) {
        return `${dateStr} · ${timeStr}`;
    }

    const endDate = new Date(end);
    const isSameDay = startDate.toDateString() === endDate.toDateString();
    const endTimeStr = endDate.toLocaleTimeString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
    });

    if (isSameDay) {
        return `${dateStr} · ${timeStr} – ${endTimeStr}`;
    }

    const endDateStr = endDate.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });

    return `${dateStr} – ${endDateStr}`;
}

function certificatesUrl(eventId?: string | number): string {
    return eventId ? `/organization/certificates?event=${eventId}` : '/organization/certificates';
}

export default function Certificates({
    events,
    selectedEventId,
    selectedEvent,
    certificatesCount,
}: CertificatesPageProps) {
    const { auth } = usePage().props as { auth?: { user?: { name?: string } } };
    const currentOrganizationName = selectedEvent?.organization?.name || auth?.user?.name || '';
    const [statusFilter, setStatusFilter] = useState<'all' | 'ongoing' | 'upcoming' | 'concluded'>('all');
    const [searchQuery, setSearchQuery] = useState('');

    const eventConcluded = selectedEvent
        ? isEventCompleted(selectedEvent) || (events.find((e) => e.id === selectedEvent.id)?.has_concluded ?? false)
        : false;

    const selectEvent = (eventId: string | number) => {
        router.get(
            certificatesUrl(eventId),
            {},
            { preserveScroll: true },
        );
    };

    const backToEvents = () => {
        router.get(
            certificatesUrl(),
            {},
            { preserveScroll: true },
        );
    };

    const filteredEvents = useMemo(() => {
        return events.filter((event) => {
            const isConcluded = event.has_concluded || event.status === 'completed';

            if (statusFilter === 'ongoing' && event.status !== 'ongoing') {
                return false;
            }
            if (statusFilter === 'upcoming' && (event.status !== 'published' || isConcluded)) {
                return false;
            }
            if (statusFilter === 'concluded' && !isConcluded) {
                return false;
            }

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const matchTitle = event.title.toLowerCase().includes(q);
                const matchVenue = (event.venue ?? '').toLowerCase().includes(q);
                const matchCategory = (event.category ?? '').toLowerCase().includes(q);

                return matchTitle || matchVenue || matchCategory;
            }

            return true;
        });
    }, [events, statusFilter, searchQuery]);

    const ongoingCount = events.filter((e) => e.status === 'ongoing').length;
    const upcomingCount = events.filter((e) => e.status === 'published' && !e.has_concluded).length;
    const concludedCount = events.filter((e) => e.has_concluded || e.status === 'completed').length;
    const customTemplateCount = events.filter((e) => e.has_custom_template).length;
    const totalCertificatesIssued = events.reduce((acc, e) => acc + (e.certificates_count ?? 0), 0);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Certificates', href: '/organization/certificates' },
        ...(selectedEvent ? [{ title: selectedEvent.title, href: certificatesUrl(selectedEvent.id) }] : []),
    ];

    // Form state for selected event
    const { data, setData, post, processing, errors } = useForm<CertificateFormData>({
        certificate_template: null,
        certificate_name_offset_y: selectedEvent?.certificate_name_offset_y ?? 48,
        certificate_name_offset_x: selectedEvent?.certificate_name_offset_x ?? 50,
        certificate_name_font_size: selectedEvent?.certificate_name_font_size ?? 48,
        certificate_size: selectedEvent?.certificate_size ?? 'a4_landscape',
        certificate_name_font_family: selectedEvent?.certificate_name_font_family ?? 'serif',
        certificate_body_font_family: selectedEvent?.certificate_body_font_family ?? 'serif',
        remove_template: false,
        redirect_to: selectedEvent ? certificatesUrl(selectedEvent.id) : undefined,
    });

    // Keep form in sync if selected event changes
    useEffect(() => {
        if (selectedEvent) {
            setData({
                certificate_template: null,
                certificate_name_offset_y: selectedEvent.certificate_name_offset_y ?? 48,
                certificate_name_offset_x: selectedEvent.certificate_name_offset_x ?? 50,
                certificate_name_font_size: selectedEvent.certificate_name_font_size ?? 48,
                certificate_size: selectedEvent.certificate_size ?? 'a4_landscape',
                certificate_name_font_family: selectedEvent.certificate_name_font_family ?? 'serif',
                certificate_body_font_family: selectedEvent.certificate_body_font_family ?? 'serif',
                remove_template: false,
                redirect_to: certificatesUrl(selectedEvent.id),
            });
        }
    }, [selectedEvent?.id]);

    const [localPreview, setLocalPreview] = useState<string | null>(null);
    const [previewName, setPreviewName] = useState<string>('Juan Dela Cruz');

    useEffect(() => {
        if (!(data.certificate_template instanceof File)) {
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

        return localPreview ?? selectedEvent?.certificate_template ?? null;
    }, [data.remove_template, selectedEvent?.certificate_template, localPreview]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedEvent) {
            return;
        }
        post(certificateUpdate.url(selectedEvent.id), {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={selectedEvent ? `${selectedEvent.title} · Certificate Template` : 'Certificates'} />

            <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 md:p-8">
                {/* When an event is selected: show Certificate Template Editor and Live Preview */}
                {selectedEvent ? (
                    <div className="space-y-6">
                        {/* Top bar with back navigation and event switcher */}
                        <div className="flex flex-col gap-4 rounded-xl border bg-card/60 p-4 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={backToEvents}
                                    className="gap-1.5 h-9"
                                >
                                    <ArrowLeft className="size-4" />
                                    <span>All Events</span>
                                </Button>
                                <div className="h-4 w-px bg-border hidden sm:block" />
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                                            {selectedEvent.title}
                                        </h2>
                                        {eventConcluded ? (
                                            <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-500 gap-1 text-xs">
                                                <Clock className="size-3" />
                                                Concluded
                                            </Badge>
                                        ) : selectedEvent.status === 'ongoing' ? (
                                            <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-500 gap-1.5 text-xs">
                                                <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                                                Ongoing
                                            </Badge>
                                        ) : (
                                            <Badge variant="secondary" className="text-xs">
                                                Upcoming
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        {formatEventDate(selectedEvent.start_datetime, selectedEvent.end_datetime)}
                                        {selectedEvent.venue ? ` · ${selectedEvent.venue}` : ''}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 w-full sm:w-72">
                                <Select
                                    value={String(selectedEvent.id)}
                                    onValueChange={selectEvent}
                                    disabled={events.length <= 1}
                                >
                                    <SelectTrigger className="w-full h-9 text-xs sm:text-sm">
                                        <SelectValue placeholder="Switch event" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {events.map((ev) => (
                                            <SelectItem key={ev.id} value={String(ev.id)}>
                                                <span className="truncate">{ev.title}</span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {/* Certificate Editor Form & Live Preview */}
                        <form onSubmit={submit} className="space-y-6">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h3 className="text-lg font-semibold tracking-tight">Certificate Template</h3>
                                    <p className="text-sm text-muted-foreground">
                                        Upload your custom certificate background (PNG or JPG). The event title should be printed on the design;
                                        EventHub automatically positions and fits the attendee's name on the certificate.
                                    </p>
                                </div>
                                <LastActorNote actor={selectedEvent.last_actor} />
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

                                {selectedEvent.certificate_template && (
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
                                eventId={selectedEvent.id}
                                nameFont={data.certificate_name_font_family}
                                bodyFont={data.certificate_body_font_family}
                                        templateUrl={previewUrl}
                                        studentName={previewName || 'Student Name'}
                                        offsetY={data.certificate_name_offset_y}
                                        offsetX={data.certificate_name_offset_x}
                                        fontSize={data.certificate_name_font_size}
                                        certificateSize={data.certificate_size}
                                        eventTitle={selectedEvent.title}
                                        organization={currentOrganizationName}
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={backToEvents}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={processing}>
                                    {processing ? 'Saving...' : 'Save Template'}
                                </Button>
                            </div>
                        </form>

                        {/* Bulk Print Export */}
                        {certificatesCount > 0 && (
                            <div className="rounded-xl border border-border/70 bg-card p-4 md:p-5">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2 text-sm font-medium">
                                            <FileText className="size-4 text-primary" />
                                            Print-Ready Bulk Certificates
                                        </div>
                                        <p className="text-sm text-muted-foreground">
                                            {certificatesCount} certificate{certificatesCount !== 1 ? 's' : ''} issued — export all as a
                                            single printable landscape PDF for evaluated participants.
                                        </p>
                                    </div>
                                    <Button asChild variant="outline" className="shrink-0 gap-2">
                                        <a href={exportBulkPdf.url(selectedEvent.id)} download>
                                            <Download className="size-4" />
                                            Export All Certificates (PDF)
                                        </a>
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    /* Initial View: Event Cards Selection Hub */
                    <div className="space-y-6">
                        {/* Page Header */}
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                                    <Award className="size-6" />
                                </div>
                                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                                    Certificates
                                </h1>
                            </div>
                            <p className="text-sm sm:text-base text-muted-foreground">
                                Select an event below to customize certificate templates, adjust name placements with live preview, and export bulk printable certificates.
                            </p>
                        </div>

                        {/* Stats Summary Highlights */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <Card className="p-4 bg-card/60 backdrop-blur-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">Eligible Events</p>
                                        <p className="text-2xl font-bold mt-1">{events.length}</p>
                                    </div>
                                    <div className="rounded-full bg-primary/10 p-2.5 text-primary">
                                        <Calendar className="size-5" />
                                    </div>
                                </div>
                            </Card>
                            <Card className="p-4 bg-card/60 backdrop-blur-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">Custom Templates</p>
                                        <p className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                                            {customTemplateCount}
                                        </p>
                                    </div>
                                    <div className="rounded-full bg-emerald-500/10 p-2.5 text-emerald-600 dark:text-emerald-400">
                                        <Sparkles className="size-5" />
                                    </div>
                                </div>
                            </Card>
                            <Card className="p-4 bg-card/60 backdrop-blur-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">Total Issued</p>
                                        <p className="text-2xl font-bold mt-1 text-primary">
                                            {totalCertificatesIssued}
                                        </p>
                                    </div>
                                    <div className="rounded-full bg-primary/10 p-2.5 text-primary">
                                        <Award className="size-5" />
                                    </div>
                                </div>
                            </Card>
                        </div>

                        {/* Search and Filter Row */}
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            {/* Filter Chips */}
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                                <Button
                                    variant={statusFilter === 'all' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('all')}
                                    className="h-8 text-xs shrink-0"
                                >
                                    All ({events.length})
                                </Button>
                                <Button
                                    variant={statusFilter === 'ongoing' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('ongoing')}
                                    className="h-8 text-xs shrink-0 gap-1.5"
                                >
                                    <span className="size-1.5 rounded-full bg-emerald-500" />
                                    Ongoing ({ongoingCount})
                                </Button>
                                <Button
                                    variant={statusFilter === 'upcoming' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('upcoming')}
                                    className="h-8 text-xs shrink-0"
                                >
                                    Upcoming ({upcomingCount})
                                </Button>
                                <Button
                                    variant={statusFilter === 'concluded' ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setStatusFilter('concluded')}
                                    className="h-8 text-xs shrink-0"
                                >
                                    Concluded ({concludedCount})
                                </Button>
                            </div>

                            {/* Search Bar */}
                            <div className="relative w-full sm:w-72">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                                <Input
                                    type="text"
                                    placeholder="Search by title, venue..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="h-9 pl-8 text-xs sm:text-sm"
                                />
                            </div>
                        </div>

                        {/* Events Grid */}
                        {filteredEvents.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                {filteredEvents.map((event) => {
                                    const isConcluded = event.has_concluded || event.status === 'completed';

                                    return (
                                        <Card
                                            key={event.id}
                                            className="group flex flex-col justify-between border transition-all duration-200 hover:shadow-md hover:border-primary/40 bg-card/80 backdrop-blur-sm overflow-hidden"
                                        >
                                            <CardHeader className="p-4 sm:p-5 pb-3">
                                                <div className="flex items-center justify-between gap-2">
                                                    <Badge variant="outline" className="text-xs uppercase tracking-wider font-semibold">
                                                        {event.category || 'General'}
                                                    </Badge>
                                                    {isConcluded ? (
                                                        <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-500 gap-1 text-xs">
                                                            <Clock className="size-3" />
                                                            Concluded
                                                        </Badge>
                                                    ) : event.status === 'ongoing' ? (
                                                        <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-500 gap-1.5 text-xs">
                                                            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                                                            Ongoing
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="secondary" className="text-xs">
                                                            Upcoming
                                                        </Badge>
                                                    )}
                                                </div>

                                                <CardTitle className="text-base sm:text-lg font-semibold line-clamp-2 mt-2 group-hover:text-primary transition-colors">
                                                    {event.title}
                                                </CardTitle>

                                                <CardDescription className="space-y-1 text-xs pt-1">
                                                    <div className="flex items-center gap-1.5 text-muted-foreground">
                                                        <Calendar className="size-3.5 shrink-0 text-muted-foreground/80" />
                                                        <span className="truncate">{formatEventDate(event.start_datetime, event.end_datetime)}</span>
                                                    </div>
                                                    {event.venue && (
                                                        <div className="flex items-center gap-1.5 text-muted-foreground">
                                                            <MapPin className="size-3.5 shrink-0 text-muted-foreground/80" />
                                                            <span className="truncate">{event.venue}</span>
                                                        </div>
                                                    )}
                                                </CardDescription>
                                            </CardHeader>

                                            <CardContent className="p-4 sm:p-5 pt-0 space-y-3">
                                                {/* Template & Status Badges */}
                                                <div className="flex flex-wrap items-center gap-2">
                                                    {event.has_custom_template ? (
                                                        <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 gap-1 text-[11px] font-normal">
                                                            <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                                                            Custom Template
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline" className="text-muted-foreground border-dashed gap-1 text-[11px] font-normal">
                                                            <Sparkles className="size-3" />
                                                            Default Template
                                                        </Badge>
                                                    )}
                                                </div>

                                                {/* Certificate Count & Attendee Info */}
                                                <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-3">
                                                    <span className="flex items-center gap-1.5">
                                                        <Award className="size-3.5 text-primary" />
                                                        <strong>{event.certificates_count ?? 0}</strong> issued
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <Users className="size-3.5" />
                                                        {event.attendances_count ?? 0} checked in
                                                    </span>
                                                </div>
                                            </CardContent>

                                            <CardFooter className="p-4 sm:p-5 pt-0 gap-2">
                                                <Button
                                                    onClick={() => selectEvent(event.id)}
                                                    className="w-full gap-1.5 text-xs sm:text-sm h-9"
                                                >
                                                    <span>Manage Certificate</span>
                                                    <ArrowRight className="size-4" />
                                                </Button>

                                                {(event.certificates_count ?? 0) > 0 && (
                                                    <Button
                                                        asChild
                                                        variant="outline"
                                                        size="icon"
                                                        className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                                                        title="Export All Certificates (PDF)"
                                                    >
                                                        <a href={exportBulkPdf.url(event.id)} download>
                                                            <Download className="size-4" />
                                                        </a>
                                                    </Button>
                                                )}
                                            </CardFooter>
                                        </Card>
                                    );
                                })}
                            </div>
                        ) : (
                            /* Empty Search / Filter State */
                            <Card className="flex flex-col items-center justify-center p-8 sm:p-12 text-center border-dashed">
                                <div className="rounded-full bg-muted p-3 text-muted-foreground mb-3">
                                    <Award className="size-8" />
                                </div>
                                <h3 className="text-base sm:text-lg font-semibold">No events found</h3>
                                <p className="text-xs sm:text-sm text-muted-foreground max-w-sm mt-1 mb-4">
                                    {searchQuery || statusFilter !== 'all'
                                        ? 'No events matched your current search or filter criteria. Try resetting your filters.'
                                        : 'You have no published or completed events eligible for certificates at this time.'}
                                </p>
                                {(searchQuery || statusFilter !== 'all') && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            setSearchQuery('');
                                            setStatusFilter('all');
                                        }}
                                        className="text-xs"
                                    >
                                        Reset Filters
                                    </Button>
                                )}
                            </Card>
                        )}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
