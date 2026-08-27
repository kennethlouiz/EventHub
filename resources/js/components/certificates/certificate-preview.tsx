import { Award } from 'lucide-react';

import { cn } from '@/lib/utils';

export interface CertificatePreviewProps {
    templateUrl: string | null;
    studentName: string;
    offsetY: number;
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
    fontSize,
    eventTitle,
    organization,
    dateLabel,
    credentialId,
    className,
}: CertificatePreviewProps) {
    if (templateUrl) {
        return (
            <div className={cn('relative overflow-hidden bg-white', className)}>
                <img src={templateUrl} alt="Certificate template" className="block h-auto w-full" />
                <p
                    className="pointer-events-none absolute left-1/2 max-w-[80%] -translate-x-1/2 -translate-y-1/2 text-center font-serif font-bold text-slate-900"
                    style={{ top: `${offsetY}%`, fontSize: `${fontSize}px` }}
                >
                    {studentName}
                </p>
            </div>
        );
    }

    return (
        <div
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
                <h3 className="inline-block border-b-2 border-slate-900 px-8 py-2 text-4xl font-bold text-slate-900">
                    {studentName}
                </h3>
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

export function downloadCertificatePng(options: {
    templateUrl: string | null;
    studentName: string;
    offsetY: number;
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
            const scaledFont = Math.max(16, Math.round(fontSize * (canvas.width / 900)));
            context.font = `bold ${scaledFont}px Georgia, 'Times New Roman', serif`;
            context.fillStyle = '#111827';
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.fillText(studentName, canvas.width / 2, canvas.height * (offsetY / 100), canvas.width * 0.8);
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

    context.fillStyle = '#0f172a';
    context.font = 'bold 56px Georgia, serif';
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
