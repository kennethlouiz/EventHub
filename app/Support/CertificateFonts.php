<?php

namespace App\Support;

class CertificateFonts
{
    public const FAMILIES = ['serif' => 'DejaVuSerif', 'sans' => 'DejaVuSans', 'mono' => 'DejaVuSansMono'];

    /** @return list<array{value: string, label: string}> */
    public static function options(): array
    {
        return [['value' => 'serif', 'label' => 'DejaVu Serif'], ['value' => 'sans', 'label' => 'DejaVu Sans'], ['value' => 'mono', 'label' => 'DejaVu Sans Mono']];
    }

    public static function family(?string $key, string $style = ''): string
    {
        $family = self::FAMILIES[$key ?? 'serif'] ?? self::FAMILIES['serif'];
        if ($style === 'italic') {
            return $family.($family === 'DejaVuSerif' ? '-Italic' : '-Oblique');
        }

        return $family.($style === 'bold' ? '-Bold' : '');
    }

    public static function path(string $family): string
    {
        return base_path('vendor/dompdf/dompdf/lib/fonts/'.$family.'.ttf');
    }
}
