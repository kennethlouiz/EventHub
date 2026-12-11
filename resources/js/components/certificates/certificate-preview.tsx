import { usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

import {
    font,
    preview,
} from '@/actions/App/Http/Controllers/Organization/CertificateTemplateController';
import { cn } from '@/lib/utils';

export const CERTIFICATE_SIZES = [
    {
        id: 'a4_landscape',
        label: 'A4 Landscape (297 × 210 mm)',
        short: 'A4 Landscape',
        aspect: 'aspect-[297/210]',
        ratio: 297 / 210,
        description: 'Standard academic & international university print size',
    },
    {
        id: 'letter_landscape',
        label: 'US Letter Landscape (11 × 8.5 in)',
        short: 'US Letter',
        aspect: 'aspect-[11/8.5]',
        ratio: 11 / 8.5,
        description: 'Standard institutional letter paper (279 × 216 mm)',
    },
    {
        id: 'widescreen_16_9',
        label: 'Digital Widescreen (16:9 · 1920×1080)',
        short: '16:9 Widescreen',
        aspect: 'aspect-video',
        ratio: 16 / 9,
        description:
            'Optimized for digital sharing, LinkedIn & screen presentation',
    },
    {
        id: 'a4_portrait',
        label: 'A4 Portrait (210 × 297 mm)',
        short: 'A4 Portrait',
        aspect: 'aspect-[210/297]',
        ratio: 210 / 297,
        description: 'Vertical orientation for formal citations & diplomas',
    },
] as const;

export type CertificateSizeId = (typeof CERTIFICATE_SIZES)[number]['id'];

export function getCertificateAspectClass(size?: string | null): string {
    switch (size) {
        case 'letter_landscape':
            return 'aspect-[11/8.5]';
        case 'widescreen_16_9':
            return 'aspect-video';
        case 'a4_portrait':
            return 'aspect-[210/297]';
        case 'a4_landscape':
        default:
            return 'aspect-[297/210]';
    }
}

export interface CertificatePreviewProps {
    eventId: number;
    templateUrl: string | null;
    studentName: string;
    offsetY: number;
    offsetX?: number;
    fontSize: number;
    nameFont?: string;
    bodyFont?: string;
    certificateSize?: string | null;
    eventTitle?: string | null;
    organization?: string | null;
    className?: string;
}

export function CertificateFontStyles() {
    const fonts = usePage().props.certificateFonts as Array<{
        value: string;
        label: string;
    }>;
    return (
        <style>
            {fonts
                .map(
                    ({ value }) =>
                        '@font-face{font-family:"Certificate-' +
                        value +
                        '";font-weight:700;font-display:block;src:url("' +
                        font.url(value) +
                        '") format("truetype");}',
                )
                .join('')}
        </style>
    );
}

export function CertificatePreview(props: CertificatePreviewProps) {
    return (
        <>
            <CertificateFontStyles />
            {props.templateUrl ? (
                <UploadedPreview {...props} />
            ) : (
                <DefaultPreview {...props} />
            )}
        </>
    );
}

function DefaultPreview({
    eventId,
    studentName,
    fontSize,
    nameFont = 'serif',
    bodyFont = 'serif',
    certificateSize = 'a4_landscape',
    className,
}: CertificatePreviewProps) {
    const requestedUrl = preview.url(eventId, {
        query: {
            name: studentName.trim() || 'Student Name',
            certificate_size: certificateSize ?? 'a4_landscape',
            certificate_name_font_size: fontSize,
            certificate_name_font_family: nameFont,
            certificate_body_font_family: bodyFont,
        },
    });
    const [url, setUrl] = useState(requestedUrl);
    useEffect(() => {
        const timeout = window.setTimeout(() => setUrl(requestedUrl), 250);
        return () => window.clearTimeout(timeout);
    }, [requestedUrl]);

    return (
        <PreviewImage
            key={url}
            url={url}
            aspect={getCertificateAspectClass(certificateSize)}
            className={className}
        />
    );
}

function PreviewImage({
    url,
    aspect,
    className,
}: {
    url: string;
    aspect: string;
    className?: string;
}) {
    const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
        'loading',
    );
    return (
        <div
            className={cn(
                'relative w-full overflow-hidden rounded-lg bg-[#fffdf9]',
                aspect,
                className,
            )}
            aria-busy={status === 'loading'}
        >
            {status === 'loading' && (
                <div
                    className="absolute inset-0 flex animate-pulse items-center justify-center bg-muted text-sm text-muted-foreground"
                    role="status"
                >
                    Loading certificate preview...
                </div>
            )}
            {status === 'error' && (
                <p
                    className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground"
                    role="alert"
                >
                    Certificate preview is unavailable. Change a setting or
                    reload to try again.
                </p>
            )}
            <img
                src={url}
                alt="Default certificate preview"
                className={cn(
                    'block h-full w-full object-contain',
                    status !== 'ready' && 'invisible',
                )}
                onLoad={() => setStatus('ready')}
                onError={() => setStatus('error')}
            />
        </div>
    );
}

function UploadedPreview({
    templateUrl,
    studentName,
    offsetY,
    offsetX = 50,
    fontSize,
    nameFont = 'serif',
    certificateSize,
    className,
}: CertificatePreviewProps) {
    const container = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    const [fittedSize, setFittedSize] = useState(fontSize);
    useEffect(() => {
        const element = container.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) =>
            setWidth(entry.contentRect.width),
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        let cancelled = false;
        const size = Math.max(16, Math.round((fontSize * width) / 900));
        const family = 'Certificate-' + nameFont;
        void document.fonts
            .load('bold ' + size + 'px "' + family + '"')
            .then(() => {
                if (cancelled || width <= 0) return;
                const context = document
                    .createElement('canvas')
                    .getContext('2d');
                if (!context) return;
                context.font = 'bold ' + size + 'px "' + family + '"';
                const measured = context.measureText(studentName).width;
                const maximum =
                    width *
                    Math.min(
                        0.85,
                        ((2 * Math.min(offsetX, 100 - offsetX)) / 100) * 0.95,
                    );
                setFittedSize(
                    measured > maximum ? (size * maximum) / measured : size,
                );
            });
        return () => {
            cancelled = true;
        };
    }, [fontSize, nameFont, offsetX, studentName, width]);

    return (
        <div
            ref={container}
            className={cn(
                'relative w-full overflow-hidden rounded-lg bg-white',
                getCertificateAspectClass(certificateSize),
                className,
            )}
        >
            <img
                src={templateUrl ?? undefined}
                alt="Certificate template"
                className="block h-full w-full object-contain"
            />
            <p
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center font-bold whitespace-nowrap text-slate-900"
                style={{
                    top: offsetY + '%',
                    left: offsetX + '%',
                    fontSize: fittedSize + 'px',
                    fontFamily: '"Certificate-' + nameFont + '"',
                }}
            >
                {studentName}
            </p>
        </div>
    );
}
