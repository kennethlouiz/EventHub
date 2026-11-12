@extends('reports.evaluation-layout')

@section('content')
    @forelse ($form->responses as $response)
        @php
            $answers = $response->answers->keyBy('evaluation_question_id');
        @endphp
        <div class="response">
            <div class="response-header">
                <h2>{{ $response->student?->name ?? 'Student unavailable' }}</h2>
                <p class="metadata"><strong>Student number</strong><br>{{ $response->student?->student_number ?? 'Not recorded' }}</p>
                <p class="metadata"><strong>Department</strong><br>{{ $response->student?->department ?? 'Not recorded' }}</p>
                <p class="metadata"><strong>Submitted at</strong><br>{{ $response->submitted_at?->format('M d, Y g:i A') ?? 'Not recorded' }}</p>
            </div>
            @foreach ($groups as $group)
                @if ($group['title'])
                    <h2>{{ $group['title'] }}</h2>
                @endif
                @foreach ($group['questions'] as $question)
                    @php
                        $answer = $answers->get($question['question_id']);
                        $answerText = match (true) {
                            $answer?->answer_rating !== null => $answer->answer_rating.'/5',
                            filled($answer?->answer_text) => $answer->answer_text,
                            default => 'Not answered',
                        };
                    @endphp
                    <h3>{{ $question['question_text'] }}</h3>
                    <div class="answer">{{ $answerText }}</div>
                @endforeach
            @endforeach
            @if ($groups->isEmpty())
                <p>No evaluation questions recorded.</p>
            @endif
        </div>
    @empty
        <p>No evaluations submitted yet.</p>
    @endforelse
@endsection
