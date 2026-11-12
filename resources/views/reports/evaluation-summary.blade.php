@extends('reports.evaluation-layout')

@section('content')
    <p class="small">Rating scale 1 = lowest, 5 = highest. Results include all submitted evaluations for this event.</p>
    @if ($responsesCount === 0)
        <p>No evaluations submitted yet.</p>
    @endif
    @foreach ($groups as $group)
        @if ($group['title'])
            <h2>{{ $group['title'] }}</h2>
        @endif
        @php($ratings = collect($group['questions'])->where('type', 'rating'))
        @if ($ratings->isNotEmpty())
            <table class="results">
                <thead>
                    <tr>
                        <th class="indicator">Indicator</th>
                        @foreach ([5, 4, 3, 2, 1] as $score)
                            <th class="score rating-score">{{ $score }}</th>
                        @endforeach
                        <th class="score answer-count">Answered</th>
                        <th class="score answer-count">Unanswered</th>
                        <th class="score average">Average</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($ratings as $question)
                        <tr>
                            <td class="indicator">{{ mb_strlen($question['question_text']) > 500 ? 'Indicator '.$loop->iteration.' (full wording below)' : $question['question_text'] }}</td>
                            @foreach ([5, 4, 3, 2, 1] as $score)
                                <td class="score">{{ $question['rating_counts'][$score] }}</td>
                            @endforeach
                            <td class="score">{{ $question['answered_count'] }}</td>
                            <td class="score">{{ $question['unanswered_count'] }}</td>
                            <td class="score">{{ $question['average_rating'] ?? '-' }}</td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
            @foreach ($ratings as $question)
                @if (mb_strlen($question['question_text']) > 500)
                    <h3>Indicator {{ $loop->iteration }}</h3>
                    <p class="feedback">{{ $question['question_text'] }}</p>
                @endif
            @endforeach
        @endif
        @foreach (collect($group['questions'])->where('type', '!=', 'rating') as $question)
            <h3>{{ $question['question_text'] }}</h3>
            <p class="small">{{ $question['answered_count'] }} answered / {{ $question['unanswered_count'] }} unanswered</p>
            @if ($question['type'] === 'text')
                @forelse ($question['text_answers'] as $answer)
                    <div class="feedback">{{ $answer }}</div>
                @empty
                    <p class="small">No written responses.</p>
                @endforelse
            @else
                <table class="results">
                    <thead>
                        <tr><th style="text-align: left">Option</th><th>Responses</th></tr>
                    </thead>
                    <tbody>
                        @forelse ($question['option_counts'] as $option => $count)
                            <tr><td>{{ $option }}</td><td class="score">{{ $count }}</td></tr>
                        @empty
                            <tr><td colspan="2">No options or responses recorded.</td></tr>
                        @endforelse
                    </tbody>
                </table>
            @endif
        @endforeach
    @endforeach
    @if ($groups->isEmpty())
        <p>No evaluation questions to summarize.</p>
    @endif
@endsection
