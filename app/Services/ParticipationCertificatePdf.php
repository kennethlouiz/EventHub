<?php

namespace App\Services;

use App\Models\Certificate;
use App\Models\Event;
use Dompdf\Cpdf;
use Illuminate\Support\Collection;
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
    public function render(Event $event, Collection $certificates): string
    {
        [$width, $height] = match ($event->certificate_size) {
            'letter_landscape' => [792.0, 612.0],
            'widescreen_16_9' => [842.0, 473.625],
            'a4_portrait' => [595.28, 841.89],
            default => [841.89, 595.28],
        };
        $pdf = new Cpdf([0, 0, $width, $height]);
        foreach ($certificates->values() as $index => $certificate) {
            $png = app(StudentCertificateFile::class)->png($certificate);
            [$imageWidth, $imageHeight] = getimagesizefromstring($png);
            if ($index > 0) {
                $pdf->newPage();
            }
            $scale = min($width / $imageWidth, $height / $imageHeight);
            $w = $imageWidth * $scale;
            $h = $imageHeight * $scale;
            $pdf->addPngFromBuf($png, 'certificate-'.$certificate->id, ($width - $w) / 2, ($height - $h) / 2, $w, $h);
        }

        return $pdf->output();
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
