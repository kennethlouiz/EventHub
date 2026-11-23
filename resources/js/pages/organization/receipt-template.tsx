import { Head, useForm } from '@inertiajs/react';
import { ImagePlus, Receipt, Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

import {
    index as eventsIndex,
    show as eventShow,
} from '@/actions/App/Http/Controllers/Organization/EventController';
import {
    edit,
    update,
} from '@/actions/App/Http/Controllers/Organization/ReceiptTemplateController';
import InputError from '@/components/input-error';
import { ReceiptFieldControls } from '@/components/receipts/receipt-field-controls';
import { ReceiptFieldList } from '@/components/receipts/receipt-field-list';
import { ReceiptPreview } from '@/components/receipts/receipt-preview';
import { ReceiptTemplateCanvas } from '@/components/receipts/receipt-template-canvas';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import EventWorkspaceLayout from '@/layouts/organization/event-workspace-layout';
import {
    receiptTemplateValues,
    updateReceiptTemplateField,
} from '@/lib/receipt-template';
import type {
    ReceiptFieldKey,
    ReceiptFieldLayout,
    ReceiptTemplate,
} from '@/lib/receipt-template';
import type { EventResource, ReceiptLayout, ReceiptResource } from '@/types';

interface Props {
    event: { data: EventResource };
    mode: ReceiptLayout;
    template: ReceiptTemplate | null;
    defaultFields: Record<ReceiptFieldKey, ReceiptFieldLayout>;
    organizationName: string;
    previewPaidAt: string;
}

export default function ReceiptTemplateEditor({
    event: eventProp,
    mode,
    template,
    defaultFields,
    organizationName,
    previewPaidAt,
}: Props) {
    const hostedEvent = eventProp.data;
    const form = useForm({
        mode,
        image: null as File | null,
        fields: template?.fields ?? defaultFields,
    });
    const [selected, setSelected] = useState<ReceiptFieldKey>('student_name');
    const [upload, setUpload] = useState<{
        image_url: string;
        width: number;
        height: number;
    } | null>(null);
    const [loadingImage, setLoadingImage] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const { setError, clearErrors } = form;
    const imageFile = form.data.image;

    useEffect(() => {
        if (!imageFile) return;
        const url = URL.createObjectURL(imageFile);
        const image = new Image();
        let active = true;
        image.onload = () => {
            if (!active) return;
            setLoadingImage(false);
            if (image.naturalWidth > 6000 || image.naturalHeight > 6000) {
                setError(
                    'image',
                    'Choose an image no larger than 6000 by 6000 pixels.',
                );
                setUpload(null);
                return;
            }
            clearErrors('image');
            setUpload({
                image_url: url,
                width: image.naturalWidth,
                height: image.naturalHeight,
            });
        };
        image.onerror = () => {
            if (!active) return;
            setLoadingImage(false);
            setUpload(null);
            setError(
                'image',
                'This image could not be opened. Choose a valid PNG or JPG file.',
            );
        };
        image.src = url;
        return () => {
            active = false;
            URL.revokeObjectURL(url);
        };
    }, [imageFile, setError, clearErrors]);

    const current = upload ?? template;
    const layout = form.data.fields[selected];
    const errors = form.errors as Record<string, string | undefined>;
    const sampleReceipt: ReceiptResource = {
        id: 0,
        receipt_number: 'EH-000001',
        layout: form.data.mode,
        paid_at: previewPaidAt,
        registered_at: previewPaidAt,
        fee: hostedEvent.fee != null ? Number(hostedEvent.fee) : 0,
        event: {
            ...hostedEvent,
            organization: {
                ...hostedEvent.organization!,
                name: organizationName,
            },
        },
    };
    const sampleValues = receiptTemplateValues(
        sampleReceipt,
        'Maria Dela Cruz',
        '2026-0001',
        'College of Computer Studies',
    );

    function changeFieldLayout(
        field: ReceiptFieldKey,
        values: Partial<ReceiptFieldLayout>,
    ) {
        form.setData((data) => ({
            ...data,
            fields: updateReceiptTemplateField(data.fields, field, values),
        }));
    }

    function changeLayout(values: Partial<ReceiptFieldLayout>) {
        changeFieldLayout(selected, values);
    }

    function save(event: FormEvent) {
        event.preventDefault();
        form.post(update.url(hostedEvent.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                form.setData('image', null);
                setUpload(null);
                if (fileInput.current) fileInput.current.value = '';
            },
        });
    }

    function chooseMode(value: ReceiptLayout) {
        form.setData((data) => ({ ...data, mode: value, image: null }));
        form.clearErrors();
        setUpload(null);
        setLoadingImage(false);
        if (fileInput.current) fileInput.current.value = '';
    }

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Events Management', href: eventsIndex.url() },
                {
                    title: hostedEvent.title,
                    href: eventShow.url(hostedEvent.id),
                },
                { title: 'Receipt Template', href: edit.url(hostedEvent.id) },
            ]}
        >
            <Head title={`Receipt Template - ${hostedEvent.title}`} />
            <EventWorkspaceLayout event={hostedEvent}>
                <form onSubmit={save} className="w-full space-y-6">
                    <header className="space-y-2">
                        <h1 className="flex items-center gap-2 text-2xl font-bold">
                            <Receipt className="size-6 text-primary" />
                            Receipt Template
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Choose the receipt layout for this event. New
                            payments use the saved choice; issued receipts keep
                            their original version.
                        </p>
                    </header>
                    <div className="grid items-start gap-6 lg:grid-cols-[320px_1fr]">
                        <div className="space-y-5">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        Receipt layout
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <fieldset
                                        disabled={form.processing}
                                        className="space-y-3"
                                    >
                                        <legend className="sr-only">
                                            Choose this event's receipt layout
                                        </legend>
                                        <Label
                                            htmlFor="receipt-mode-default"
                                            className="flex cursor-pointer items-center gap-3 rounded-lg border p-3"
                                        >
                                            <input
                                                id="receipt-mode-default"
                                                type="radio"
                                                name="receipt-mode"
                                                value="default"
                                                checked={
                                                    form.data.mode === 'default'
                                                }
                                                onChange={() =>
                                                    chooseMode('default')
                                                }
                                            />
                                            Default EventHub receipt
                                        </Label>
                                        <Label
                                            htmlFor="receipt-mode-goods"
                                            className="flex cursor-pointer items-center gap-3 rounded-lg border p-3"
                                        >
                                            <input
                                                id="receipt-mode-goods"
                                                type="radio"
                                                name="receipt-mode"
                                                value="goods"
                                                checked={
                                                    form.data.mode === 'goods'
                                                }
                                                onChange={() =>
                                                    chooseMode('goods')
                                                }
                                            />
                                            Goods Receipt
                                        </Label>
                                        <Label
                                            htmlFor="receipt-mode-custom"
                                            className="flex cursor-pointer items-center gap-3 rounded-lg border p-3"
                                        >
                                            <input
                                                id="receipt-mode-custom"
                                                type="radio"
                                                name="receipt-mode"
                                                value="custom"
                                                checked={
                                                    form.data.mode === 'custom'
                                                }
                                                onChange={() =>
                                                    chooseMode('custom')
                                                }
                                            />
                                            Uploaded image template
                                        </Label>
                                    </fieldset>
                                    <p className="text-xs text-muted-foreground">
                                        Receipt settings apply to future
                                        payments. Your uploaded template stays
                                        available when you switch layouts.
                                    </p>
                                    <InputError message={form.errors.mode} />
                                </CardContent>
                            </Card>
                            {form.data.mode === 'custom' && (
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-base">
                                            Receipt image
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-3">
                                        <Label htmlFor="receipt-image">
                                            Upload PNG or JPG
                                        </Label>
                                        <Input
                                            id="receipt-image"
                                            ref={fileInput}
                                            type="file"
                                            accept="image/png,image/jpeg"
                                            disabled={form.processing}
                                            onChange={(event) => {
                                                const file =
                                                    event.target.files?.[0];
                                                if (!file) return;
                                                if (
                                                    ![
                                                        'image/png',
                                                        'image/jpeg',
                                                    ].includes(file.type) ||
                                                    file.size > 5 * 1024 * 1024
                                                ) {
                                                    form.setError(
                                                        'image',
                                                        'Choose a PNG or JPG image up to 5 MB.',
                                                    );
                                                    event.target.value = '';
                                                    return;
                                                }
                                                form.clearErrors('image');
                                                setUpload(null);
                                                setLoadingImage(true);
                                                form.setData('image', file);
                                            }}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Up to 5 MB and 6000 × 6000 pixels.
                                            Leave payment fields blank in the
                                            design. The original image
                                            proportions are preserved.
                                        </p>
                                        <InputError
                                            message={form.errors.image}
                                        />
                                    </CardContent>
                                </Card>
                            )}
                            {form.data.mode === 'custom' && current && (
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-base">
                                            Field placement
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <ReceiptFieldList
                                            fields={form.data.fields}
                                            selected={selected}
                                            onSelect={setSelected}
                                            onToggle={(field, enabled) => {
                                                changeFieldLayout(field, {
                                                    enabled,
                                                });
                                                if (enabled) setSelected(field);
                                            }}
                                            disabled={form.processing}
                                        />
                                        <InputError
                                            message={
                                                errors[
                                                    `fields.${selected}.enabled`
                                                ]
                                            }
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Uncheck details already included in
                                            your image. Select a field here or
                                            drag its text in the preview.
                                            Sliders provide precise adjustments.
                                            Positions and widths are percentages
                                            of the image.
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Sample values are for placement
                                            only. Issued receipts use the saved
                                            receipt number, payment date, payer,
                                            and amount automatically.
                                        </p>
                                        <ReceiptFieldControls
                                            layout={layout}
                                            onChange={changeLayout}
                                            disabled={
                                                form.processing ||
                                                layout.enabled === false
                                            }
                                            errors={{
                                                x: errors[
                                                    `fields.${selected}.x`
                                                ],
                                                y: errors[
                                                    `fields.${selected}.y`
                                                ],
                                                width: errors[
                                                    `fields.${selected}.width`
                                                ],
                                                font_size:
                                                    errors[
                                                        `fields.${selected}.font_size`
                                                    ],
                                            }}
                                        />
                                        {layout.enabled === false && (
                                            <p className="text-xs text-muted-foreground">
                                                This field is hidden. Check it
                                                above to show and adjust it
                                                again.
                                            </p>
                                        )}
                                        <fieldset
                                            disabled={
                                                form.processing ||
                                                layout.enabled === false
                                            }
                                            className="grid grid-cols-2 gap-3"
                                        >
                                            <legend className="sr-only">
                                                Selected field text style
                                            </legend>
                                            <div className="space-y-2">
                                                <Label htmlFor="receipt-color">
                                                    Text color
                                                </Label>
                                                <Input
                                                    id="receipt-color"
                                                    type="color"
                                                    value={layout.color}
                                                    onChange={(event) =>
                                                        changeLayout({
                                                            color: event.target
                                                                .value,
                                                        })
                                                    }
                                                />
                                                <InputError
                                                    message={
                                                        errors[
                                                            `fields.${selected}.color`
                                                        ]
                                                    }
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="receipt-align">
                                                    Alignment
                                                </Label>
                                                <select
                                                    id="receipt-align"
                                                    className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                                                    value={layout.align}
                                                    onChange={(event) =>
                                                        changeLayout({
                                                            align: event.target
                                                                .value as ReceiptFieldLayout['align'],
                                                        })
                                                    }
                                                >
                                                    <option value="left">
                                                        Left
                                                    </option>
                                                    <option value="center">
                                                        Center
                                                    </option>
                                                    <option value="right">
                                                        Right
                                                    </option>
                                                </select>
                                            </div>
                                        </fieldset>
                                        <InputError message={errors.fields} />
                                    </CardContent>
                                </Card>
                            )}
                            <Button
                                type="submit"
                                className="w-full"
                                disabled={
                                    (form.data.mode === 'custom' && !current) ||
                                    loadingImage ||
                                    Boolean(form.errors.image) ||
                                    form.processing
                                }
                            >
                                <Save className="size-4" />
                                {form.processing
                                    ? 'Saving...'
                                    : 'Save receipt settings'}
                            </Button>
                            {form.progress && (
                                <p className="text-sm text-muted-foreground">
                                    Uploading {form.progress.percentage}%
                                </p>
                            )}
                            {Object.entries(errors)
                                .filter(
                                    ([key]) =>
                                        key !== 'image' &&
                                        key !== 'fields' &&
                                        !key.startsWith(`fields.${selected}.`),
                                )
                                .map(([key, message]) => (
                                    <InputError key={key} message={message} />
                                ))}
                        </div>
                        <Card className="overflow-hidden">
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Preview with sample payment details
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="overflow-auto">
                                {form.data.mode !== 'custom' ? (
                                    <ReceiptPreview
                                        receipt={sampleReceipt}
                                        studentName="Maria Dela Cruz"
                                        studentNumber="2026-0001"
                                        department="College of Computer Studies"
                                    />
                                ) : current ? (
                                    <ReceiptTemplateCanvas
                                        template={{
                                            ...current,
                                            fields: form.data.fields,
                                        }}
                                        values={sampleValues}
                                        selectedField={selected}
                                        onFieldSelect={setSelected}
                                        onFieldMove={changeFieldLayout}
                                        onFieldResize={changeFieldLayout}
                                        disabled={form.processing}
                                    />
                                ) : (
                                    <div className="flex min-h-80 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-6 text-center text-muted-foreground">
                                        <ImagePlus className="size-10" />
                                        <p>
                                            No image template selected for this
                                            event.
                                        </p>
                                        <p className="text-sm">
                                            Upload a blank receipt image to
                                            preview and customize it.
                                        </p>
                                    </div>
                                )}
                                {loadingImage && (
                                    <p
                                        className="mt-3 text-sm text-muted-foreground"
                                        role="status"
                                    >
                                        Loading image...
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </form>
            </EventWorkspaceLayout>
        </AppLayout>
    );
}
