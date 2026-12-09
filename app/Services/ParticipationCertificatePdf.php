<?php

namespace App\Services;

use App\Models\Certificate;
use App\Models\Event;
use Barryvdh\DomPDF\Facade\Pdf as PdfFacade;
use Barryvdh\DomPDF\PDF;
use Dompdf\Cpdf;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class ParticipationCertificatePdf
{
    /**
     * Embed PNG bytes on an aspect-preserving PDF page fitted to A4 bounds.
     *
     * Pixel dimensions determine scaling; PDF dimensions are points. Returns
     * raw PDF bytes rather than a response or a stored file.
     *
     * @throws RuntimeException When bytes do not describe a readable PNG.
     */
    public function fromPng(string $png): string
    {
        $dimensions = @getimagesizefromstring($png);
        if ($dimensions === false || $dimensions[2] !== IMAGETYPE_PNG) {
            throw new RuntimeException('Could not read the certificate PNG dimensions.');
        }

        [$width, $height] = $dimensions;
        [$maxWidth, $maxHeight] = $width >= $height ? [841.89, 595.28] : [595.28, 841.89];
        $scale = min($maxWidth / $width, $maxHeight / $height);
        $pageWidth = $width * $scale;
        $pageHeight = $height * $scale;

        $pdf = new Cpdf([0, 0, $pageWidth, $pageHeight]);
        $pdf->addPngFromBuf($png, 'certificate', 0, 0, $pageWidth, $pageHeight);

        return $pdf->output();
    }

    /**
     * @param  Collection<int, Certificate>  $certificates
     */
    public function render(Event $event, Collection $certificates): PDF
    {
        $event->loadMissing('organization');
        $templateBase64 = null;
        $disk = Storage::disk('public');

        if ($event->certificate_template && $disk->exists($event->certificate_template)) {
            $raw = $disk->get($event->certificate_template);
            $mimeType = $disk->mimeType($event->certificate_template) ?: 'image/png';
            $templateBase64 = 'data:'.$mimeType.';base64,'.base64_encode((string) $raw);
        }

        $baseFontSize = (int) ($event->certificate_name_font_size ?? 48);
        $offsetX = (int) ($event->certificate_name_offset_x ?? 50);
        $maxAllowedWidth = min(920.0, 2 * min($offsetX, 100 - $offsetX) / 100.0 * 950.0);

        foreach ($certificates as $certificate) {
            $studentName = $certificate->student?->name ?? 'Participant';
            $certificate->scaled_font_size = self::calculateScaledFontSize($studentName, $baseFontSize, $maxAllowedWidth);
            $certificate->scaled_fallback_font_size = self::calculateScaledFontSize($studentName, 36, 620.0);
        }

        $certificateSize = $event->certificate_size ?? 'a4_landscape';
        $pdf = PdfFacade::loadView('certificates.bulk', [
            'event' => $event,
            'certificates' => $certificates,
            'templateBase64' => $templateBase64,
            'offsetY' => (int) ($event->certificate_name_offset_y ?? 48),
            'offsetX' => $offsetX,
            'fontSize' => $baseFontSize,
            'certificateSize' => $certificateSize,
        ]);

        return match ($certificateSize) {
            'letter_landscape' => $pdf->setPaper('letter', 'landscape'),
            'widescreen_16_9' => $pdf->setPaper([0, 0, 842.0, 473.6]),
            'a4_portrait' => $pdf->setPaper('a4', 'portrait'),
            default => $pdf->setPaper('a4', 'landscape'),
        };
    }

    /**
     * Compute an auto-fitted font size for a student name to guarantee it fits on a single line.
     */
    public static function calculateScaledFontSize(string $name, int $baseFontSize, float $maxAllowedWidth): int
    {
        $trimmed = trim($name);
        if ($trimmed === '' || $baseFontSize <= 12) {
            return $baseFontSize;
        }

        $chars = preg_split('//u', $trimmed, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $totalEm = 0.0;
        foreach ($chars as $char) {
            if (preg_match('/[mwMW]/u', $char)) {
                $totalEm += 0.88;
            } elseif (preg_match('/[A-Z]/u', $char)) {
                $totalEm += 0.72;
            } elseif (preg_match('/[ijlIt1.,;:!\s]/u', $char)) {
                $totalEm += 0.32;
            } elseif (preg_match('/[fr]/u', $char)) {
                $totalEm += 0.42;
            } else {
                $totalEm += 0.56;
            }
        }

        $estimatedWidth = $totalEm * $baseFontSize;
        if ($estimatedWidth > $maxAllowedWidth && $estimatedWidth > 0) {
            $scaleFactor = $maxAllowedWidth / $estimatedWidth;

            return max(14, (int) floor($baseFontSize * $scaleFactor));
        }

        return $baseFontSize;
    }
}
