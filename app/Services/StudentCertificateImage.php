<?php

namespace App\Services;

use App\Models\Certificate;
use App\Models\Event;
use App\Support\CertificateFonts;
use App\Support\PublicStoragePath;
use GdImage;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

/**
 * Render certificate PNG bytes using GD/FreeType and bundled Dompdf fonts.
 *
 * Public templates are decoded with an image-memory check and scaled to a
 * maximum 1920-pixel edge. Name offsets are percentages; font size scales with
 * canvas width. This renderer neither checks eligibility nor stores output.
 */
class StudentCertificateImage
{
    private const FONT_DIRECTORY = 'vendor/dompdf/dompdf/lib/fonts/';

    private const MAX_TEMPLATE_EDGE = 1920;

    /**
     * Load certificate relations and encode either the custom or default canvas.
     *
     * @throws RuntimeException When template reading/decoding or PNG encoding fails.
     */
    public function render(Certificate $certificate): string
    {
        $certificate->loadMissing(['event.organization', 'student']);
        $event = $certificate->event;
        $name = $certificate->student->name;
        $template = PublicStoragePath::toStoredPath($event->certificate_template);

        return $this->encode($template === null ? $this->defaultImage($event, $name) : $this->templateImage($event, $template, $name));
    }

    /** Render a default preview without issuing a certificate or storing files. */
    public function preview(Event $event, string $name): string
    {
        $event->loadMissing('organization');

        return $this->encode($this->defaultImage($event, $name));
    }

    private function encode(GdImage $image): string
    {
        ob_start();
        try {
            $encoded = imagepng($image);
        } finally {
            $png = ob_get_clean();
        }
        if (! $encoded || $png === false || $png === '') {
            throw new RuntimeException('Could not encode the certificate PNG.');
        }

        return $png;
    }

    private function templateImage(Event $event, string $template, string $name): GdImage
    {
        $contents = Storage::disk('public')->get($template);
        $dimensions = $contents === null ? false : @getimagesizefromstring($contents);

        if ($dimensions === false) {
            throw new RuntimeException("Certificate template for event {$event->id} is unavailable.");
        }

        [$sourceWidth, $sourceHeight] = $dimensions;
        $scale = min(1, self::MAX_TEMPLATE_EDGE / max($sourceWidth, $sourceHeight));
        $width = max(1, (int) round($sourceWidth * $scale));
        $height = max(1, (int) round($sourceHeight * $scale));

        $memoryLimit = ini_parse_quantity((string) ini_get('memory_limit'));
        $imageMemory = 4 * ($sourceWidth * $sourceHeight + $width * $height);
        if ($memoryLimit > 0 && memory_get_usage(true) + $imageMemory + 32 * 1024 * 1024 > $memoryLimit) {
            throw new RuntimeException("Certificate template for event {$event->id} is too large to decode.");
        }

        $background = @imagecreatefromstring($contents);
        if ($background === false) {
            throw new RuntimeException("Could not decode the certificate template for event {$event->id}.");
        }

        $image = imagecreatetruecolor($width, $height);
        imagefill($image, 0, 0, 0xFFFFFF);
        imagecopyresampled($image, $background, 0, 0, 0, 0, $width, $height, $sourceWidth, $sourceHeight);

        $offsetX = (int) ($event->certificate_name_offset_x ?? 50);
        $offsetY = (int) ($event->certificate_name_offset_y ?? 48);
        $fontSize = max(16, round(($event->certificate_name_font_size ?? 48) * $width / 900));
        $maximumWidth = $width * min(0.85, 2 * min($offsetX, 100 - $offsetX) / 100 * 0.95);

        $this->centerText($image, $name, $width * $offsetX / 100, $height * $offsetY / 100, $fontSize, CertificateFonts::family($event->certificate_name_font_family, 'bold'), 0x0F172A, $maximumWidth);

        return $image;
    }

    private function defaultImage(Event $event, string $name): GdImage
    {
        [$width, $height] = match ($event->certificate_size) {
            'letter_landscape' => [1294, 1000],
            'widescreen_16_9' => [1920, 1080],
            'a4_portrait' => [1000, 1414],
            default => [1414, 1000],
        };
        $scale = $width / 900;
        $center = $width / 2;
        $image = imagecreatetruecolor($width, $height);
        imagefill($image, 0, 0, 0xFFFDF9);
        foreach ([[16, 4, 0x0F172A], [23, 1.5, 0xD97706], [28, 1, 0xEBCB9B]] as [$inset, $thickness, $color]) {
            $margin = (int) round($inset * $scale);
            imagesetthickness($image, max(1, (int) round($thickness * $scale)));
            imagerectangle($image, $margin, $margin, $width - $margin, $height - $margin, $color);
        }
        imagesetthickness($image, max(1, (int) round($scale)));
        foreach ([1, -1] as $horizontal) {
            foreach ([1, -1] as $vertical) {
                $x = $horizontal === 1 ? 21 * $scale : $width - 21 * $scale;
                $y = $vertical === 1 ? 21 * $scale : $height - 21 * $scale;
                foreach ([0, 5] as $shift) {
                    imageline($image, (int) ($x + $horizontal * $shift * $scale), (int) ($y + $vertical * $shift * $scale), (int) ($x + $horizontal * 20 * $scale), (int) ($y + $vertical * $shift * $scale), 0xB45309);
                    imageline($image, (int) ($x + $horizontal * $shift * $scale), (int) ($y + $vertical * $shift * $scale), (int) ($x + $horizontal * $shift * $scale), (int) ($y + $vertical * 20 * $scale), 0xB45309);
                }
                imageline($image, (int) $x, (int) $y, (int) ($x + $horizontal * 15 * $scale), (int) ($y + $vertical * 15 * $scale), 0xB45309);
            }
        }
        $crestY = (int) round($height * 0.14);
        $diameter = (int) round(38 * $scale);
        imagefilledellipse($image, (int) $center, $crestY, $diameter, $diameter, 0xFDE68A);
        imageellipse($image, (int) $center, $crestY, $diameter, $diameter, 0xD97706);
        imageellipse($image, (int) $center, $crestY - (int) (3 * $scale), (int) (13 * $scale), (int) (13 * $scale), 0x92400E);
        foreach ([-1, 1] as $direction) {
            imageline($image, (int) ($center + $direction * 4 * $scale), $crestY + (int) (3 * $scale), (int) ($center + $direction * 7 * $scale), $crestY + (int) (12 * $scale), 0x92400E);
            imageline($image, (int) ($center + $direction * 7 * $scale), $crestY + (int) (12 * $scale), (int) $center, $crestY + (int) (9 * $scale), 0x92400E);
        }
        $bodyFont = CertificateFonts::family($event->certificate_body_font_family);
        $boldFont = CertificateFonts::family($event->certificate_body_font_family, 'bold');
        $this->centerText($image, 'REPUBLIC OF THE PHILIPPINES', $center, $height * 0.205, 10 * $scale, $boldFont, 0x92400E, $width * 0.8);
        $this->centerText($image, 'CAMARINES SUR POLYTECHNIC COLLEGES', $center, $height * 0.25, 18 * $scale, $boldFont, 0x0F172A, $width * 0.84);
        $this->centerText($image, 'Nabua, Camarines Sur', $center, $height * 0.29, 10 * $scale, $bodyFont, 0x64748B, $width * 0.8);
        $titleY = $height * 0.40;
        $this->centerText($image, 'CERTIFICATE OF PARTICIPATION', $center, $titleY, 30 * $scale, $boldFont, 0x0F172A, $width * 0.82);
        foreach ([-1, 1] as $direction) {
            $x = $center + $direction * $width * 0.43;
            $r = 3 * $scale;
            imagefilledpolygon($image, [(int) ($x - $r), (int) $titleY, (int) $x, (int) ($titleY - $r), (int) ($x + $r), (int) $titleY, (int) $x, (int) ($titleY + $r)], 0xB45309);
            imageline($image, (int) ($x + $direction * 8 * $scale), (int) $titleY, (int) ($x + $direction * 20 * $scale), (int) $titleY, 0xB45309);
        }
        $this->centerText($image, 'This is proudly presented to', $center, $height * 0.455, 14 * $scale, CertificateFonts::family($event->certificate_body_font_family, 'italic'), 0x475569, $width * 0.8);
        $this->centerText($image, $name, $center, $height * 0.575, ($event->certificate_name_font_size ?? 48) * $scale, CertificateFonts::family($event->certificate_name_font_family, 'bold'), 0x0F172A, $width * 0.82);
        imageline($image, (int) ($width * 0.12), (int) ($height * 0.64), (int) ($width * 0.88), (int) ($height * 0.64), 0xB45309);
        $organizer = $event->organization?->name;
        $body = 'for actively participating and successfully completing the official evaluation and requirements for "'.$event->title.'"'
            .($organizer ? ' organized by '.$organizer : '').' via CSPC EventHub.';
        $fontSize = 16 * $scale;
        do {
            $lines = $this->wrapText($body, $width * 0.79, $fontSize, $bodyFont);
            $fits = count($lines) * $fontSize * 1.5 <= $height * 0.19;
            if (! $fits) {
                $fontSize *= 0.92;
            }
        } while (! $fits && $fontSize > 8 * $scale);
        foreach ($lines as $index => $line) {
            $this->centerText($image, $line, $center, $height * 0.74 + $index * $fontSize * 1.5, $fontSize, $bodyFont, 0x334155, $width * 0.79);
        }

        return $image;
    }

    private function centerText(
        GdImage $image,
        string $text,
        float $x,
        float $y,
        float $pixelSize,
        string $family,
        int $color,
        ?float $maximumWidth = null,
    ): int {
        $font = base_path(self::FONT_DIRECTORY.$family.'.ttf');
        $points = $pixelSize * 0.75;
        [$left, $top, $right, $bottom] = $this->textBounds($text, $points, $font);
        $width = $right - $left;

        if ($maximumWidth !== null && $width > $maximumWidth) {
            $points *= $maximumWidth / $width;
            [$left, $top, $right, $bottom] = $this->textBounds($text, $points, $font);
        }

        imagettftext($image, $points, 0, (int) round($x - ($left + $right) / 2), (int) round($y - ($top + $bottom) / 2), $color, $font, $text);

        return $right - $left;
    }

    /**
     * @return array{int, int, int, int}
     */
    private function textBounds(string $text, float $points, string $font): array
    {
        $box = imagettfbbox($points, 0, $font, $text);
        if ($box === false) {
            throw new RuntimeException('Could not measure certificate text.');
        }

        return [min($box[0], $box[6]), min($box[5], $box[7]), max($box[2], $box[4]), max($box[1], $box[3])];
    }

    /**
     * @return list<string>
     */
    private function wrapText(string $text, float $maximumWidth, float $fontSize, string $family): array
    {
        $font = CertificateFonts::path($family);
        $words = preg_split('/\s+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $lines = [];
        $line = '';

        foreach ($words as $word) {
            $candidate = $line === '' ? $word : $line.' '.$word;
            [$left, , $right] = $this->textBounds($candidate, $fontSize * 0.75, $font);
            if ($line !== '' && $right - $left > $maximumWidth) {
                $lines[] = $line;
                $line = $word;
            } else {
                $line = $candidate;
            }
        }

        return [...$lines, $line];
    }
}
