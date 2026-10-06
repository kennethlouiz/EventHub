<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $event->title }} — Certificates</title>
    @php
        $certSize = $certificateSize ?? 'a4_landscape';
        $isPortrait = ($certSize === 'a4_portrait');
        $widthPt = match ($certSize) {
            'letter_landscape' => 792.0,
            'widescreen_16_9' => 842.0,
            'a4_portrait' => 595.28,
            default => 841.89,
        };
        $heightPt = match ($certSize) {
            'letter_landscape' => 612.0,
            'widescreen_16_9' => 473.6,
            'a4_portrait' => 841.89,
            default => 595.28,
        };
    @endphp
    <style>
        @page {
            margin: 0;
            size: {{ $widthPt }}pt {{ $heightPt }}pt;
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }

        html, body {
            margin: 0;
            padding: 0;
            width: {{ $widthPt }}pt;
            height: {{ $heightPt }}pt;
            font-family: "DejaVu Serif", Georgia, "Times New Roman", serif;
            background: #ffffff;
        }

        .certificate-page {
            position: relative;
            width: {{ $widthPt }}pt;
            height: {{ $heightPt }}pt;
            page-break-after: always;
            page-break-inside: avoid;
            overflow: hidden;
            background: #fffdf9;
        }

        .certificate-page:last-child {
            page-break-after: avoid;
        }

        .template-img {
            position: absolute;
            top: 0;
            left: 0;
            width: {{ $widthPt }}pt;
            height: {{ $heightPt }}pt;
            z-index: 1;
        }

        .student-name-overlay {
            position: absolute;
            font-weight: bold;
            font-family: "DejaVu Serif", Georgia, "Times New Roman", serif;
            color: #0f172a;
            white-space: nowrap;
            overflow: hidden;
            line-height: 1.2;
            z-index: 2;
        }

        /* Fallback Certificate Styling */
        .fallback-cert {
            position: absolute;
            top: 0;
            left: 0;
            width: {{ $widthPt }}pt;
            height: {{ $heightPt }}pt;
            background: #fffdf9;
            text-align: center;
        }

        .outer-border {
            position: absolute;
            top: 16pt;
            right: 16pt;
            bottom: 16pt;
            left: 16pt;
            border: 5pt solid #0f172a;
        }

        .inner-border {
            position: absolute;
            top: 24pt;
            right: 24pt;
            bottom: 24pt;
            left: 24pt;
            border: 2pt solid #d97706;
        }

        .dash-border {
            position: absolute;
            top: 30pt;
            right: 30pt;
            bottom: 30pt;
            left: 30pt;
            border: 1pt dashed #b45309;
        }

        .fallback-cert-content {
            position: relative;
            z-index: 2;
            padding: {{ $isPortrait ? '80pt 40pt' : '55pt 48pt' }};
        }

        .header-country {
            font-size: 8pt;
            letter-spacing: 3pt;
            color: #92400e;
            font-weight: bold;
            text-transform: uppercase;
            font-family: "DejaVu Sans", sans-serif;
            margin-bottom: 3pt;
        }

        .header-institution {
            font-size: 15pt;
            letter-spacing: 2pt;
            color: #0f172a;
            font-weight: bold;
            text-transform: uppercase;
            margin-bottom: 2pt;
        }

        .header-sub {
            font-size: 8pt;
            color: #64748b;
            font-family: "DejaVu Sans", sans-serif;
            margin-bottom: {{ $isPortrait ? '28pt' : '18pt' }};
        }

        .title-divider {
            font-size: 10pt;
            color: #d97706;
            margin-bottom: 3pt;
        }

        .fallback-heading {
            font-size: {{ $isPortrait ? '22pt' : '20pt' }};
            letter-spacing: 3pt;
            color: #0f172a;
            font-weight: bold;
            text-transform: uppercase;
            margin-bottom: 4pt;
        }

        .fallback-certify {
            font-size: 11pt;
            color: #475569;
            font-style: italic;
            margin-bottom: {{ $isPortrait ? '20pt' : '12pt' }};
        }

        .fallback-name {
            font-size: {{ $isPortrait ? '34pt' : '32pt' }};
            font-weight: bold;
            color: #0f172a;
            border-bottom: 2pt solid #d97706;
            display: inline-block;
            padding: 2pt 36pt 6pt;
            margin-bottom: {{ $isPortrait ? '28pt' : '18pt' }};
            max-width: {{ $widthPt * 0.75 }}pt;
            white-space: nowrap;
        }

        .fallback-body {
            font-size: 11pt;
            color: #334155;
            max-width: {{ $widthPt * 0.72 }}pt;
            margin: 0 auto;
            line-height: 1.5;
        }

        .fallback-body strong {
            color: #0f172a;
            font-family: "DejaVu Sans", sans-serif;
        }
    </style>
</head>
<body>
    @php
        $offsetXVal = (float) ($offsetX ?? 50);
        $centerPt = $widthPt * ($offsetXVal / 100.0);
        $boxWidthPt = max(200.0, min($widthPt * 0.9, min($centerPt, $widthPt - $centerPt) * 1.95));
        $boxLeftPt = $centerPt - ($boxWidthPt / 2.0);
    @endphp
    @foreach ($certificates as $certificate)
        @php
            $certFontSize = $certificate->scaled_font_size ?? $fontSize;
            $fallbackFontSize = $certificate->scaled_fallback_font_size ?? 32;
        @endphp
        <div class="certificate-page">
            @if ($templateBase64)
                <img src="{{ $templateBase64 }}" alt="Certificate template" class="template-img" />
                <p
                    class="student-name-overlay"
                    style="top: {{ $offsetY }}%; left: {{ round($boxLeftPt, 2) }}pt; width: {{ round($boxWidthPt, 2) }}pt; margin-top: -{{ round($certFontSize * 0.6) }}px; font-size: {{ $certFontSize }}px; text-align: center;"
                >
                    {{ $certificate->student?->name ?? 'Participant' }}
                </p>
            @else
                <div class="fallback-cert">
                    <div class="outer-border"></div>
                    <div class="inner-border"></div>
                    <div class="dash-border"></div>
                    <div class="fallback-cert-content">
                        <p class="header-country">Republic of the Philippines</p>
                        <h1 class="header-institution">Camarines Sur Polytechnic Colleges</h1>
                        <p class="header-sub">Nabua, Camarines Sur</p>

                        <p class="title-divider">&#10022; &mdash;&mdash;&mdash;&mdash;&mdash;&mdash;&mdash;&mdash;&mdash;&mdash;&mdash;&mdash;&mdash;&mdash; &#10022;</p>
                        <h2 class="fallback-heading">Certificate of Participation</h2>
                        <p class="fallback-certify">This certificate is proudly conferred upon</p>

                        <p class="fallback-name" style="font-size: {{ $fallbackFontSize }}pt;">
                            {{ $certificate->student?->name ?? 'Participant' }}
                        </p>

                        <p class="fallback-body">
                            for actively participating and successfully completing the official evaluation and requirements for
                            <strong>&ldquo;{{ $event->title }}&rdquo;</strong>
                            @if ($event->organization?->name)
                                organized by {{ $event->organization->name }}
                            @endif
                            via CSPC EventHub.
                        </p>
                    </div>
                </div>
            @endif
        </div>
    @endforeach
</body>
</html>
