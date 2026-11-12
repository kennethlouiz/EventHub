<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $event->title }} - {{ $reportTitle }}</title>
    <style>
        @page { margin: 36px 36px 54px; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #172033; line-height: 1.5; }
        .header { border-bottom: 3px solid #527dcc; padding-bottom: 12px; margin-bottom: 18px; }
        .brand { color: #527dcc; font-size: 13px; font-weight: bold; }
        h1 { font-size: 21px; margin: 4px 0; }
        .event-title { font-size: 16px; margin-bottom: 8px; }
        .metadata { color: #526077; margin: 4px 0; }
        .totals { background: #f0f5fc; padding: 10px; margin: 18px 0; }
        h2 { font-size: 14px; color: #375f9f; page-break-after: avoid; margin-top: 22px; }
        h3 { font-size: 12px; page-break-after: avoid; }
        table.results { border-collapse: collapse; width: 100%; margin: 10px 0 18px; table-layout: fixed; }
        .results th, .results td { border-bottom: 1px solid #dce3ef; padding: 7px 3px; vertical-align: top; }
        .results th { background: #f0f5fc; font-size: 9px; }
        .indicator { width: 33%; text-align: left; }
        .rating-score { width: 6%; }
        .answer-count { width: 13%; }
        .average { width: 11%; }
        .score { text-align: center; }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; }
        .feedback { white-space: pre-wrap; border-left: 2px solid #dce3ef; padding-left: 8px; margin: 10px 0; }
        body, .feedback, .indicator { word-wrap: break-word; }
        .footer { position: fixed; bottom: -34px; left: 0; right: 0; border-top: 1px solid #dce3ef; padding-top: 5px; font-size: 9px; color: #526077; }
        .response + .response { page-break-before: always; }
        .response-header { page-break-inside: avoid; border-bottom: 1px solid #dce3ef; padding-bottom: 10px; }
        .response-header h2 { margin-top: 12px; }
        .answer { white-space: pre-wrap; background: #f5f7fb; padding: 8px; margin-bottom: 16px; word-wrap: break-word; }
        .small { font-size: 10px; color: #526077; }
    </style>
</head>
<body>
    <div class="header">
        <div class="brand">EventHub</div>
        <h1>{{ $reportTitle }}</h1>
        <div class="event-title">{{ $event->title }}</div>
        <p class="metadata"><strong>Host organization</strong><br>{{ $event->organization?->name ?? 'Organization unavailable' }}</p>
        <p class="metadata"><strong>Schedule</strong><br>{{ $event->start_datetime?->format('M d, Y g:i A') ?? 'Not scheduled' }} @if ($event->end_datetime) to {{ $event->end_datetime->format('M d, Y g:i A') }} @endif</p>
        <p class="metadata"><strong>Evaluation</strong><br>{{ $form->title }}</p>
    </div>
    <div class="totals">
        <strong>{{ $responsesCount }} submitted evaluations</strong><br>
        <span class="small">Generated {{ $generatedAt->format('M d, Y g:i A') }}</span>
    </div>
    @yield('content')
    <div class="footer">EventHub - {{ $reportTitle }}</div>
</body>
</html>
