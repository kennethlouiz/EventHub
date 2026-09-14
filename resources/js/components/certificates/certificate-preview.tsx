import { Award } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

export interface CertificatePreviewProps {
    templateUrl: string | null;
    studentName: string;
    offsetY: number;
    offsetX?: number;
    fontSize: number;
    eventTitle?: string | null;
    organization?: string | null;
    dateLabel?: string | null;
    credentialId?: string | null;
    className?: string;
}

export function CertificatePreview({
    templateUrl,
    studentName,
    offsetY,
    offsetX = 50,
    fontSize,
    eventTitle,
    organization,
    dateLabel,
    credentialId,
    className,
}: CertificatePreviewProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [containerWidth, setContainerWidth] = useState<number>(0);

    useLayoutEffect(() => {
        const container = containerRef.current;
        if (!container) {
            return;
        }

        const updateWidth = () => {
            const width = container.getBoundingClientRect().width;
            if (width > 0) {
                setContainerWidth(width);
            }
        };

        updateWidth();

        const observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                if (entry.contentRect.width > 0) {
                    setContainerWidth(entry.contentRect.width);
                }
            }
        });

        observer.observe(container);

        return () => {
            observer.disconnect();
        };
    }, []);

    const maxAllowedRatio = Math.min(0.85, (2 * Math.min(offsetX, 100 - offsetX)) / 100 * 0.95);

    // Calculate auto-adjusted font size so the name always fits cleanly on a single line
    const dynamicFontSize = useMemoAutoScaledFontSize({
        name: studentName,
        baseFontSize: fontSize,
        containerWidth,
        fontFamily: "Georgia, 'Times New Roman', serif",
        fontWeight: 'bold',
        maxAllowedRatio,
        referenceWidth: 900,
    });

    if (templateUrl) {
        return (
            <div ref={containerRef} className={cn('relative overflow-hidden bg-white select-none', className)}>
                <img src={templateUrl} alt="Certificate template" className="block h-auto w-full" />
                <p
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-center font-serif font-bold text-slate-900"
                    style={{
                        top: `${offsetY}%`,
                        left: `${offsetX}%`,
                        fontSize: `${dynamicFontSize}px`,
                        maxWidth: '90%',
                    }}
                >
                    {studentName}
                </p>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className={cn(
                'relative overflow-hidden bg-stone-50 p-8 text-center font-serif text-slate-800 md:p-12',
                className,
            )}
        >
            <div className="absolute inset-4 border-[12px] border-double border-slate-200" />
            <div className="absolute inset-8 border border-slate-300" />
            <div className="relative z-10 space-y-8">
                <div className="mb-4 flex justify-center">
                    <Award className="h-20 w-20 text-slate-400" />
                </div>
                <div className="space-y-2">
                    <h4 className="text-lg font-bold tracking-[0.2em] text-slate-500 uppercase">
                        Certificate of Participation
                    </h4>
                    <div className="mx-auto h-px w-32 bg-slate-300" />
                </div>
                <p className="text-lg text-slate-600">This is to certify that</p>
                <div className="mx-auto flex max-w-[85%] justify-center border-b-2 border-slate-900 px-4 py-2">
                    <h3
                        className="whitespace-nowrap font-bold text-slate-900 transition-all"
                        style={{
                            fontSize: `${dynamicFontSize || 36}px`,
                        }}
                    >
                        {studentName}
                    </h3>
                </div>
                <p className="mx-auto max-w-md leading-relaxed text-slate-600 italic">
                    has successfully completed the evaluation for{' '}
                    <span className="font-bold not-italic">"{eventTitle ?? 'this event'}"</span>
                    {organization ? ` organized by ${organization}` : ''}
                    {dateLabel ? ` issued on ${dateLabel}` : ''} via CSPC EventHub.
                </p>
                {credentialId && (
                    <p className="text-xs tracking-wide text-slate-500 uppercase">Credential {credentialId}</p>
                )}
            </div>
        </div>
    );
}

/**
 * Hook to dynamically calculate auto-scaled font size for a single line of text.
 */
function useMemoAutoScaledFontSize({
    name,
    baseFontSize,
    containerWidth,
    fontFamily,
    fontWeight = 'bold',
    maxAllowedRatio = 0.82,
    referenceWidth = 900,
}: {
    name: string;
    baseFontSize: number;
    containerWidth: number;
    fontFamily: string;
    fontWeight?: string;
    maxAllowedRatio?: number;
    referenceWidth?: number;
}): number {
    const [calculatedSize, setCalculatedSize] = useState<number>(() => {
        return Math.max(12, Math.round(baseFontSize * (containerWidth > 0 ? containerWidth / referenceWidth : 1)));
    });

    useLayoutEffect(() => {
        if (!name || containerWidth <= 0) {
            setCalculatedSize(baseFontSize);
            return;
        }

        // Proportional base font size relative to rendered container width
        const scaledBaseFont = Math.max(
            12,
            Math.round(baseFontSize * (containerWidth / referenceWidth)),
        );

        const maxAllowedWidth = containerWidth * maxAllowedRatio;

        // Measure text width using an offscreen canvas
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) {
            setCalculatedSize(scaledBaseFont);
            return;
        }

        context.font = `${fontWeight} ${scaledBaseFont}px ${fontFamily}`;
        const measuredWidth = context.measureText(name).width;

        if (measuredWidth > maxAllowedWidth && measuredWidth > 0) {
            // Auto scale font size down so it fits in a single line
            const scaleFactor = maxAllowedWidth / measuredWidth;
            const finalSize = Math.max(10, Math.floor(scaledBaseFont * scaleFactor));
            setCalculatedSize(finalSize);
        } else {
            setCalculatedSize(scaledBaseFont);
        }
    }, [name, baseFontSize, containerWidth, fontFamily, fontWeight, maxAllowedRatio, referenceWidth]);

    return calculatedSize;
}

export function downloadCertificatePng(options: {
    templateUrl: string | null;
    studentName: string;
    offsetY: number;
    offsetX?: number;
    fontSize: number;
    eventTitle?: string | null;
    organization?: string | null;
    dateLabel?: string | null;
    credentialId?: string | null;
    fileName: string;
}): void {
    const {
        templateUrl,
        studentName,
        offsetY,
        offsetX = 50,
        fontSize,
        eventTitle,
        organization,
        dateLabel,
        credentialId,
        fileName,
    } = options;

    if (templateUrl) {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            const context = canvas.getContext('2d');

            if (!context) {
                return;
            }

            context.drawImage(image, 0, 0);
            const baseFont = Math.max(16, Math.round(fontSize * (canvas.width / 900)));
            const effectiveRatio = Math.min(0.85, (2 * Math.min(offsetX, 100 - offsetX)) / 100 * 0.95);
            const maxLineWidth = canvas.width * effectiveRatio;

            // Measure text width and scale font down if name is too long to fit on one line
            let effectiveFont = baseFont;
            context.font = `bold ${effectiveFont}px Georgia, 'Times New Roman', serif`;
            const textWidth = context.measureText(studentName).width;

            if (textWidth > maxLineWidth && textWidth > 0) {
                const scale = maxLineWidth / textWidth;
                effectiveFont = Math.max(14, Math.floor(baseFont * scale));
                context.font = `bold ${effectiveFont}px Georgia, 'Times New Roman', serif`;
            }

            context.fillStyle = '#111827';
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            // Render cleanly on single line without squishing glyphs, centered at offsetX
            context.fillText(studentName, canvas.width * (offsetX / 100), canvas.height * (offsetY / 100));
            triggerDownload(canvas, fileName);
        };
        image.src = templateUrl;

        return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 850;
    const context = canvas.getContext('2d');

    if (!context) {
        return;
    }

    context.fillStyle = '#fafaf9';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#e7e5e4';
    context.lineWidth = 16;
    context.strokeRect(32, 32, canvas.width - 64, canvas.height - 64);
    context.strokeStyle = '#d6d3d1';
    context.lineWidth = 2;
    context.strokeRect(64, 64, canvas.width - 128, canvas.height - 128);

    context.fillStyle = '#78716c';
    context.font = 'bold 28px Georgia, serif';
    context.textAlign = 'center';
    context.fillText('CERTIFICATE OF PARTICIPATION', canvas.width / 2, 180);

    context.fillStyle = '#57534e';
    context.font = '24px Georgia, serif';
    context.fillText('This is to certify that', canvas.width / 2, 280);

    // Auto-adjust font size for fallback certificate template so name stays on 1 line
    const baseFallbackFont = 56;
    const maxFallbackWidth = canvas.width * 0.82;
    let effectiveFallbackFont = baseFallbackFont;
    context.font = `bold ${effectiveFallbackFont}px Georgia, serif`;
    const fallbackTextWidth = context.measureText(studentName).width;

    if (fallbackTextWidth > maxFallbackWidth && fallbackTextWidth > 0) {
        const scale = maxFallbackWidth / fallbackTextWidth;
        effectiveFallbackFont = Math.max(18, Math.floor(baseFallbackFont * scale));
        context.font = `bold ${effectiveFallbackFont}px Georgia, serif`;
    }

    context.fillStyle = '#0f172a';
    context.fillText(studentName, canvas.width / 2, 380);

    const body = `has successfully completed the evaluation for "${eventTitle ?? 'this event'}"${
        organization ? ` organized by ${organization}` : ''
    }${dateLabel ? ` issued on ${dateLabel}` : ''} via CSPC EventHub.`;

    context.fillStyle = '#57534e';
    context.font = 'italic 22px Georgia, serif';
    wrapCanvasText(context, body, canvas.width / 2, 480, 820, 32);

    if (credentialId) {
        context.font = '16px Georgia, serif';
        context.fillText(`Credential ${credentialId}`, canvas.width / 2, 720);
    }

    triggerDownload(canvas, fileName);
}

function triggerDownload(canvas: HTMLCanvasElement, fileName: string): void {
    const link = document.createElement('a');
    link.download = fileName;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

function wrapCanvasText(
    context: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number,
): void {
    const words = text.split(' ');
    let line = '';
    let offset = 0;

    for (const word of words) {
        const testLine = line === '' ? word : `${line} ${word}`;
        const metrics = context.measureText(testLine);

        if (metrics.width > maxWidth && line !== '') {
            context.fillText(line, x, y + offset);
            line = word;
            offset += lineHeight;
        } else {
            line = testLine;
        }
    }

    context.fillText(line, x, y + offset);
}
