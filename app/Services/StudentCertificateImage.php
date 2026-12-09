<?php

namespace App\Services;

use App\Models\Certificate;
use App\Models\Event;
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

        $image = $template === null
            ? $this->defaultImage($certificate, $event, $name)
            : $this->templateImage($event, $template, $name);

        ob_start();

        try {
            $encoded = imagepng($image);
        } finally {
            $png = ob_get_clean();
        }

        if (! $encoded || $png === false || $png === '') {
            throw new RuntimeException("Could not encode certificate {$certificate->id} as a PNG.");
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

        $this->centerText($image, $name, $width * $offsetX / 100, $height * $offsetY / 100, $fontSize, 'DejaVuSerif-Bold', 0x0F172A, $maximumWidth);

        return $image;
    }

    private function defaultImage(Certificate $certificate, Event $event, string $name): GdImage
    {
        [$width, $height] = match ($event->certificate_size) {
            'letter_landscape' => [1294, 1000],
            'widescreen_16_9' => [1920, 1080],
            'a4_portrait' => [1000, 1414],
            default => [1414, 1000],
        };

        $image = imagecreatetruecolor($width, $height);
        imagefill($image, 0, 0, 0xFFFDF9);

        imagesetthickness($image, 10);
        imagerectangle($image, 24, 24, $width - 24, $height - 24, 0x0F172A);
        imagesetthickness($image, 3);
        imagerectangle($image, 42, 42, $width - 42, $height - 42, 0xD97706);
        imagesetthickness($image, 1);
        imagesetstyle($image, [
            ...array_fill(0, 8, 0xB45309),
            ...array_fill(0, 6, IMG_COLOR_TRANSPARENT),
        ]);
        imagerectangle($image, 54, 54, $width - 54, $height - 54, IMG_COLOR_STYLED);

        $portrait = $height > $width;
        $center = $width / 2;
        $headerY = $portrait ? 220 : 160;
        $titleY = $portrait ? 380 : 280;
        $nameY = $portrait ? 580 : 430;

        $this->centerText($image, 'REPUBLIC OF THE PHILIPPINES', $center, $headerY - 50, 16, 'DejaVuSans-Bold', 0x92400E);
        $this->centerText($image, 'CAMARINES SUR POLYTECHNIC COLLEGES', $center, $headerY - 20, 26, 'DejaVuSerif-Bold', 0x0F172A);
        $this->centerText($image, 'Nabua, Camarines Sur', $center, $headerY + 8, 14, 'DejaVuSans', 0x64748B);
        $this->centerText($image, '✦ ──────────────────────── ✦', $center, $titleY - 35, 18, 'DejaVuSans', 0xB45309);
        $this->centerText($image, 'CERTIFICATE OF PARTICIPATION', $center, $titleY, 36, 'DejaVuSerif-Bold', 0x0F172A);
        $this->centerText($image, 'This is proudly presented to', $center, $titleY + 45, 20, 'DejaVuSerif-Italic', 0x475569);
        $nameWidth = $this->centerText($image, $name, $center, $nameY, $portrait ? 48 : 52, 'DejaVuSerif-Bold', 0x0F172A, $width * 0.78);

        $underline = min($width * 0.4, max(180, $nameWidth / 2 + 30));
        imagesetthickness($image, 2);
        imageline($image, (int) round($center - $underline), $nameY + 25, (int) round($center + $underline), $nameY + 25, 0xB45309);

        $organizer = $event->organization?->name;
        $date = $certificate->issued_at?->format('F j, Y');
        $body = "for actively participating and successfully completing the official evaluation and requirements for \"{$event->title}\""
            .($organizer ? " organized by {$organizer}" : '')
            .($date ? " on {$date}" : '')
            .' via CSPC EventHub.';
        $bodyY = $portrait ? 780 : 570;
        $bodyWidth = $width * 0.75;

        foreach ($this->wrapText($body, $bodyWidth) as $index => $line) {
            $this->centerText($image, $line, $center, $bodyY + $index * 32, 19, 'DejaVuSerif', 0x334155, $bodyWidth);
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
    private function wrapText(string $text, float $maximumWidth): array
    {
        $font = base_path(self::FONT_DIRECTORY.'DejaVuSerif.ttf');
        $words = preg_split('/\s+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $lines = [];
        $line = '';

        foreach ($words as $word) {
            $candidate = $line === '' ? $word : $line.' '.$word;
            [$left, , $right] = $this->textBounds($candidate, 19 * 0.75, $font);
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
