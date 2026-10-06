import { Award } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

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
        description: 'Optimized for digital sharing, LinkedIn & screen presentation',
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
    templateUrl: string | null;
    studentName: string;
    offsetY: number;
    offsetX?: number;
    fontSize: number;
    certificateSize?: string | null;
    eventTitle?: string | null;
    organization?: string | null;
    dateLabel?: string | null;
    credentialId?: string | null;
    className?: string;
}

function CornerOrnament({ position }: { position: 'tl' | 'tr' | 'bl' | 'br' }) {
    const transforms = {
        tl: '',
        tr: 'rotate-90',
        bl: '-rotate-90',
        br: 'rotate-180',
    };

    return (
        <svg
            className={cn('w-6 h-6 sm:w-10 sm:h-10 text-amber-700/80 pointer-events-none select-none', transforms[position])}
            viewBox="0 0 40 40"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
        >
            <path
                d="M3 3H18C18 3 18 10 10 18C3 18 3 3 3 3Z"
                fill="currentColor"
                fillOpacity="0.12"
            />
            <path
                d="M2 2H22M2 2V22M2 2L15 15M5 5H16M5 5V16"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
            />
            <circle cx="5" cy="5" r="1.5" fill="currentColor" />
            <circle cx="14" cy="14" r="1.2" fill="currentColor" />
        </svg>
    );
}

export function CertificatePreview({
    templateUrl,
    studentName,
    offsetY,
    offsetX = 50,
    fontSize,
    certificateSize = 'a4_landscape',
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

    const aspectClass = getCertificateAspectClass(certificateSize);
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
            <div
                ref={containerRef}
                className={cn('relative overflow-hidden bg-white select-none w-full shadow-md rounded-lg', aspectClass, className)}
            >
                <img
                    src={templateUrl}
                    alt="Certificate template"
                    className="w-full h-full object-contain block"
                />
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

    const isPortrait = certificateSize === 'a4_portrait';

    return (
        <div
            ref={containerRef}
            className={cn(
                'relative w-full overflow-hidden bg-[#fffdf9] select-none rounded-xl shadow-lg border border-amber-900/10',
                aspectClass,
                className,
            )}
        >
            {/* Multi-layered luxury institutional borders */}
            <div className="absolute inset-2 sm:inset-3 border-2 sm:border-4 border-slate-900 rounded-lg pointer-events-none" />
            <div className="absolute inset-3.5 sm:inset-5 border border-amber-600/70 rounded-md pointer-events-none" />
            <div className="absolute inset-4.5 sm:inset-6.5 border border-dashed border-amber-500/25 rounded-xs pointer-events-none" />

            {/* Corner Ornaments */}
            <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20">
                <CornerOrnament position="tl" />
            </div>
            <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                <CornerOrnament position="tr" />
            </div>
            <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-20">
                <CornerOrnament position="bl" />
            </div>
            <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-20">
                <CornerOrnament position="br" />
            </div>

            {/* Certificate Content Body */}
            <div
                className={cn(
                    'relative z-10 flex h-full flex-col justify-around text-center font-serif text-slate-800',
                    isPortrait
                        ? 'p-6 sm:p-12 md:p-14'
                        : 'p-4 sm:p-8 md:p-10',
                )}
            >
                {/* 1. Institutional Header & Crest */}
                <div className="space-y-1 pt-1 sm:pt-2">
                    <div className="mx-auto mb-1 flex items-center justify-center gap-2">
                        <div className="h-9 w-9 sm:h-12 sm:w-12 rounded-full border-2 border-amber-600/80 bg-gradient-to-br from-amber-100 via-amber-200 to-amber-300 shadow-xs flex items-center justify-center text-amber-900 ring-2 ring-amber-500/20">
                            <Award className="h-5 w-5 sm:h-7 sm:w-7 text-amber-800" />
                        </div>
                    </div>
                    <p className="text-[9px] sm:text-[11px] font-bold tracking-[0.25em] text-amber-800 uppercase font-sans">
                        Republic of the Philippines
                    </p>
                    <h3 className="text-xs sm:text-base md:text-lg font-bold tracking-[0.16em] text-slate-900 uppercase font-serif">
                        Camarines Sur Polytechnic Colleges
                    </h3>
                    <p className="text-[8px] sm:text-[10px] text-slate-500 tracking-wider font-sans">
                        Nabua, Camarines Sur
                    </p>
                </div>

                {/* 2. Certificate Title */}
                <div className="space-y-1">
                    <div className="flex items-center justify-center gap-2 sm:gap-3">
                        <div className="h-px w-8 sm:w-16 bg-gradient-to-r from-transparent via-amber-600 to-amber-700" />
                        <span className="text-amber-700 text-[10px] sm:text-xs">✦</span>
                        <h2 className="text-sm sm:text-xl md:text-2xl lg:text-3xl font-black tracking-[0.12em] text-slate-900 uppercase font-serif">
                            Certificate of Participation
                        </h2>
                        <span className="text-amber-700 text-[10px] sm:text-xs">✦</span>
                        <div className="h-px w-8 sm:w-16 bg-gradient-to-l from-transparent via-amber-600 to-amber-700" />
                    </div>
                    <p className="text-[10px] sm:text-xs md:text-sm text-slate-600 italic font-serif">
                        This is proudly presented to
                    </p>
                </div>

                {/* 3. Recipient Name */}
                <div className="mx-auto flex w-full max-w-[85%] justify-center border-b-2 border-amber-700/80 px-4 pb-1">
                    <h1
                        className="whitespace-nowrap font-serif font-black tracking-wide text-slate-900 transition-all drop-shadow-xs"
                        style={{
                            fontSize: `${dynamicFontSize || (isPortrait ? 28 : 34)}px`,
                            lineHeight: 1.15,
                        }}
                    >
                        {studentName}
                    </h1>
                </div>

                {/* 4. Citation Statement */}
                <p className="mx-auto max-w-xl text-[10px] sm:text-xs md:text-sm leading-relaxed text-slate-700 font-serif px-2">
                    for actively participating and successfully completing the official evaluation and requirements for{' '}
                    <strong className="font-bold text-slate-900 font-sans not-italic">
                        "{eventTitle ?? 'Event Program'}"
                    </strong>
                    {organization ? ` organized by ${organization}` : ''}
                    {dateLabel ? ` on ${dateLabel}` : ''} via CSPC EventHub.
                </p>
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
    certificateSize?: string | null;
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
        certificateSize = 'a4_landscape',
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

            context.fillStyle = '#0f172a';
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            // Render cleanly on single line centered at offsetX
            context.fillText(studentName, canvas.width * (offsetX / 100), canvas.height * (offsetY / 100));
            triggerDownload(canvas, fileName);
        };
        image.src = templateUrl;

        return;
    }

    // Fallback Initial Certificate Canvas Generation matching selected dimensions
    const canvas = document.createElement('canvas');
    let width = 1414;
    let height = 1000;

    switch (certificateSize) {
        case 'letter_landscape':
            width = 1294;
            height = 1000;
            break;
        case 'widescreen_16_9':
            width = 1920;
            height = 1080;
            break;
        case 'a4_portrait':
            width = 1000;
            height = 1414;
            break;
        case 'a4_landscape':
        default:
            width = 1414;
            height = 1000;
            break;
    }

    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');

    if (!context) {
        return;
    }

    // 1. Parchment background
    context.fillStyle = '#fffdf9';
    context.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Luxury multi-tier borders
    context.strokeStyle = '#0f172a';
    context.lineWidth = 10;
    context.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

    context.strokeStyle = '#d97706';
    context.lineWidth = 3;
    context.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);

    context.setLineDash([8, 6]);
    context.strokeStyle = '#b45309';
    context.lineWidth = 1.5;
    context.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);
    context.setLineDash([]);

    // 3. Header
    const isPortrait = certificateSize === 'a4_portrait';
    const centerY = isPortrait ? 220 : 160;

    context.textAlign = 'center';
    context.textBaseline = 'middle';

    context.fillStyle = '#92400e';
    context.font = 'bold 16px sans-serif';
    context.fillText('REPUBLIC OF THE PHILIPPINES', canvas.width / 2, centerY - 50);

    context.fillStyle = '#0f172a';
    context.font = 'bold 26px Georgia, serif';
    context.fillText('CAMARINES SUR POLYTECHNIC COLLEGES', canvas.width / 2, centerY - 20);

    context.fillStyle = '#64748b';
    context.font = '14px sans-serif';
    context.fillText('Nabua, Camarines Sur', canvas.width / 2, centerY + 8);

    // 4. Certificate Title
    const titleY = isPortrait ? 380 : 280;
    context.fillStyle = '#b45309';
    context.font = 'bold 18px Georgia, serif';
    context.fillText('✦ ──────────────────────── ✦', canvas.width / 2, titleY - 35);

    context.fillStyle = '#0f172a';
    context.font = 'bold 36px Georgia, serif';
    context.fillText('CERTIFICATE OF PARTICIPATION', canvas.width / 2, titleY);

    context.fillStyle = '#475569';
    context.font = 'italic 20px Georgia, serif';
    context.fillText('This is proudly presented to', canvas.width / 2, titleY + 45);

    // 5. Recipient Name
    const nameY = isPortrait ? 580 : 430;
    const baseFallbackFont = isPortrait ? 48 : 52;
    const maxFallbackWidth = canvas.width * 0.78;
    let effectiveFallbackFont = baseFallbackFont;

    context.font = `bold ${effectiveFallbackFont}px Georgia, serif`;
    const fallbackTextWidth = context.measureText(studentName).width;

    if (fallbackTextWidth > maxFallbackWidth && fallbackTextWidth > 0) {
        const scale = maxFallbackWidth / fallbackTextWidth;
        effectiveFallbackFont = Math.max(20, Math.floor(baseFallbackFont * scale));
        context.font = `bold ${effectiveFallbackFont}px Georgia, serif`;
    }

    context.fillStyle = '#0f172a';
    context.fillText(studentName, canvas.width / 2, nameY);

    // Name underline
    context.strokeStyle = '#b45309';
    context.lineWidth = 2.5;
    context.beginPath();
    const underlineHalfWidth = Math.min(canvas.width * 0.4, Math.max(180, (fallbackTextWidth * (effectiveFallbackFont / baseFallbackFont)) / 2 + 30));
    context.moveTo(canvas.width / 2 - underlineHalfWidth, nameY + 25);
    context.lineTo(canvas.width / 2 + underlineHalfWidth, nameY + 25);
    context.stroke();

    // 6. Body citation
    const bodyY = isPortrait ? 780 : 570;
    const bodyText = `for actively participating and successfully completing the official evaluation and requirements for "${eventTitle ?? 'this event'}"${
        organization ? ` organized by ${organization}` : ''
    }${dateLabel ? ` on ${dateLabel}` : ''} via CSPC EventHub.`;

    context.fillStyle = '#334155';
    context.font = '19px Georgia, serif';
    wrapCanvasText(context, bodyText, canvas.width / 2, bodyY, canvas.width * 0.75, 32);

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
