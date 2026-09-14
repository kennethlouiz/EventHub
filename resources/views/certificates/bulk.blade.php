<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $event->title }} — Certificates</title>
    <style>
        @page {
            margin: 0;
            size: 841.89pt 595.28pt;
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }

        html, body {
            margin: 0;
            padding: 0;
            width: 841.89pt;
            height: 595.28pt;
            font-family: "DejaVu Serif", Georgia, "Times New Roman", serif;
            background: #ffffff;
        }

        .certificate-page {
            position: relative;
            width: 841.89pt;
            height: 595.28pt;
            page-break-after: always;
            page-break-inside: avoid;
            overflow: hidden;
        }

        .certificate-page:last-child {
            page-break-after: avoid;
        }

        .template-img {
            position: absolute;
            top: 0;
            left: 0;
            width: 841.89pt;
            height: 595.28pt;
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

        .fallback-cert {
            position: absolute;
            top: 0;
            left: 0;
            width: 841.89pt;
            height: 595.28pt;
            background: #fafaf9;
            text-align: center;
            border: 16pt double #e7e5e4;
        }

        .inner-border {
            position: absolute;
            top: 24pt;
            right: 24pt;
            bottom: 24pt;
            left: 24pt;
            border: 1.5pt solid #d6d3d1;
        }

        .fallback-cert-content {
            position: relative;
            z-index: 2;
            padding-top: 55pt;
        }

        .fallback-heading {
            font-size: 22pt;
            letter-spacing: 4pt;
            color: #78716c;
            font-weight: bold;
            text-transform: uppercase;
            margin-bottom: 14pt;
        }

        .fallback-divider {
            width: 110pt;
            height: 1.5pt;
            background: #d6d3d1;
            margin: 0 auto 26pt;
        }

        .fallback-certify {
            font-size: 15pt;
            color: #57534e;
            margin-bottom: 26pt;
        }

        .fallback-name {
            font-size: 36pt;
            font-weight: bold;
            color: #0f172a;
            border-bottom: 2pt solid #0f172a;
            display: inline-block;
            padding: 4pt 36pt 10pt;
            margin-bottom: 30pt;
            max-width: 650pt;
            white-space: nowrap;
        }

        .fallback-body {
            font-size: 14pt;
            color: #57534e;
            font-style: italic;
            max-width: 540pt;
            margin: 0 auto 40pt;
            line-height: 1.6;
        }

        .fallback-code {
            font-size: 9.5pt;
            letter-spacing: 2pt;
            color: #a8a29e;
            text-transform: uppercase;
        }
    </style>
</head>
<body>
    @php
        $offsetXVal = (float) ($offsetX ?? 50);
        $centerPt = 841.89 * ($offsetXVal / 100.0);
        $boxWidthPt = max(200.0, min(760.0, min($centerPt, 841.89 - $centerPt) * 1.95));
        $boxLeftPt = $centerPt - ($boxWidthPt / 2.0);
    @endphp
    @foreach ($certificates as $certificate)
        @php
            $certFontSize = $certificate->scaled_font_size ?? $fontSize;
            $fallbackFontSize = $certificate->scaled_fallback_font_size ?? 36;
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
                    <div class="inner-border"></div>
                    <div class="fallback-cert-content">
                        <p class="fallback-heading">Certificate of Participation</p>
                        <div class="fallback-divider"></div>
                        <p class="fallback-certify">This is to certify that</p>
                        <p class="fallback-name" style="font-size: {{ $fallbackFontSize }}pt;">{{ $certificate->student?->name ?? 'Participant' }}</p>
                        <p class="fallback-body">
                            has successfully completed the evaluation for
                            &ldquo;{{ $event->title }}&rdquo;
                            @if ($event->organization?->name)
                                organized by {{ $event->organization->name }}
                            @endif
                            via CSPC EventHub.
                        </p>
                        <p class="fallback-code">Credential&nbsp;{{ $certificate->certificate_code }}</p>
                    </div>
                </div>
            @endif
        </div>
    @endforeach
</body>
</html>
