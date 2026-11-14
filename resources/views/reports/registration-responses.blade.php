<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $event->title }} - Registration responses</title>
    <style>
        @page { margin: 36px 36px 54px; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #172033; line-height: 1.5; word-wrap: break-word; }
        .header { border-bottom: 3px solid #527dcc; padding-bottom: 12px; margin-bottom: 16px; }
        .brand { color: #527dcc; font-size: 13px; font-weight: bold; }
        h1 { font-size: 21px; margin: 4px 0; }
        .event-title { font-size: 16px; margin-bottom: 8px; }
        .metadata { color: #526077; margin: 4px 0; }
        .totals { background: #f0f5fc; padding: 10px; margin: 16px 0; }
        .small { font-size: 9px; color: #526077; }
        .response + .response { page-break-before: always; }
        .response-header { page-break-inside: avoid; border-bottom: 1px solid #dce3ef; padding-bottom: 10px; }
        h2 { font-size: 15px; color: #375f9f; margin: 16px 0 8px; page-break-after: avoid; }
        h3 { font-size: 12px; margin: 16px 0 6px; page-break-after: avoid; word-wrap: break-word; }
        .student-details { width: 100%; border-collapse: collapse; table-layout: fixed; }
        .student-details td { width: 50%; vertical-align: top; padding: 4px 12px 4px 0; word-wrap: break-word; }
        .answer { white-space: pre-wrap; background: #f5f7fb; padding: 8px; margin: 0 0 12px; word-wrap: break-word; }
        .footer { position: fixed; bottom: -34px; left: 0; right: 0; border-top: 1px solid #dce3ef; padding-top: 5px; font-size: 9px; color: #526077; }
    </style>
</head>
<body>
    <div class="header">
        <div class="brand">EventHub</div>
        <h1>Registration responses</h1>
        <div class="event-title">{{ $event->title }}</div>
        <p class="metadata"><strong>Host organization</strong><br>{{ $event->organization?->name ?? 'Organization unavailable' }}</p>
        <p class="metadata"><strong>Schedule</strong><br>{{ $event->scheduleDescription() }}</p>
        @if ($event->venue)<p class="metadata"><strong>Venue</strong><br>{{ $event->venue }}</p>@endif
    </div>
    <div class="totals">
        <strong>{{ count($responses) }} {{ count($responses) === 1 ? 'respondent' : 'respondents' }} / {{ $questionsCount }} {{ $questionsCount === 1 ? 'question' : 'questions' }}</strong><br>
        <span class="small">All registered and waitlisted respondents. Generated {{ $generatedAt->format('M d, Y g:i A') }}</span>
    </div>
    @forelse ($responses as $response)
        <div class="response">
            <div class="response-header">
                <h2>{{ $loop->iteration }}. {{ $response['student']['name'] ?? 'Student unavailable' }}</h2>
                <table class="student-details">
                    <tr><td><strong>Student number</strong><br>{{ $response['student']['student_number'] ?? 'Not recorded' }}</td><td><strong>Email</strong><br>{{ $response['student']['email'] ?? 'Not recorded' }}</td></tr>
                    <tr><td><strong>Department</strong><br>{{ $response['student']['department'] ?? 'Not recorded' }}</td><td><strong>Course</strong><br>{{ $response['student']['course'] ?? 'Not recorded' }}</td></tr>
                    <tr><td><strong>Year level / Section</strong><br>{{ $response['student']['year_level'] ?? 'Not recorded' }} / {{ $response['student']['section'] ?? 'Not recorded' }}</td><td><strong>Registered at</strong><br>{{ $response['registered_at'] ? \Carbon\Carbon::parse($response['registered_at'])->timezone(config('app.timezone'))->format('M d, Y g:i A') : 'Not recorded' }}</td></tr>
                    <tr><td><strong>Status</strong><br>{{ ucfirst($response['status']) }}</td><td>@if ($event->hasFee())<strong>Payment status</strong><br>{{ ucfirst($response['payment_status'] ?? 'unpaid') }}@endif</td></tr>
                </table>
            </div>
            @php($answers = collect($response['answers'])->keyBy('question_id'))
            @forelse ($groups as $group)
                @if ($group['title'])
                    <h2>{{ $group['title'] }}</h2>
                    @if ($group['description'])<p class="metadata">{{ $group['description'] }}</p>@endif
                @endif
                @foreach ($group['questions'] as $question)
                    @php($answer = $answers->get($question->id))
                    <h3>{{ $question->question_text }} @if ($question->is_required)<span class="small">(Required)</span>@endif</h3>
                    <div class="answer">{{ filled($answer['answer_text'] ?? null) ? $answer['answer_text'] : 'Not answered' }}</div>
                @endforeach
            @empty
                <p>No registration questions recorded.</p>
            @endforelse
        </div>
    @empty
        <p>No registration responses yet.</p>
    @endforelse
    <div class="footer">EventHub - Registration responses</div>
</body>
</html>