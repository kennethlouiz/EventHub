<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $event['title'] }} report</title>
    <style>
        @page { margin: 32px 36px; }
        body { color: #1f2937; font-family: DejaVu Sans, sans-serif; font-size: 10px; line-height: 1.45; }
        h1 { color: #0f172a; font-size: 22px; margin: 0 0 4px; }
        h2 { border-bottom: 1px solid #cbd5e1; color: #0f172a; font-size: 14px; margin: 22px 0 8px; padding-bottom: 4px; }
        h3 { color: #334155; font-size: 11px; margin: 12px 0 5px; }
        p { margin: 3px 0; }
        table { border-collapse: collapse; margin: 6px 0 12px; width: 100%; }
        th, td { border: 1px solid #dbe3ec; padding: 5px 6px; text-align: left; vertical-align: top; }
        th { background: #eef2f7; color: #334155; font-weight: bold; }
        .header { border-bottom: 3px solid #1d4ed8; margin-bottom: 16px; padding-bottom: 12px; }
        .muted { color: #64748b; }
        .metrics { width: 100%; }
        .metrics td { background: #f8fafc; width: 25%; }
        .metric-value { color: #0f172a; display: block; font-size: 16px; font-weight: bold; }
        .notice { background: #fff7ed; border: 1px solid #fed7aa; color: #9a3412; padding: 8px; }
        .page-break { page-break-before: always; }
        .footer { color: #64748b; font-size: 8px; margin-top: 20px; text-align: center; }
    </style>
</head>
<body>
    <div class="header">
        <p class="muted">{{ $organization->name }}</p>
        <h1>{{ $event['title'] }}</h1>
        <p>Event Report & Analytics</p>
        <p class="muted">
            {{ $event['category'] }}
            @if ($event['competition_kind'])
                · {{ str_replace('_', ' ', $event['competition_kind']) }}
            @endif
            · {{ ucfirst($event['status']) }}
        </p>
    </div>

    <h2>Event information</h2>
    <table>
        <tr>
            <th>Schedule</th>
            <td>{{ $event['start_datetime'] ?? 'Not set' }} to {{ $event['end_datetime'] ?? 'Not set' }}</td>
            <th>Venue</th>
            <td>{{ $event['venue'] ?? 'Not set' }}</td>
        </tr>
        @if ($event['description'])
            <tr>
                <th>Description</th>
                <td colspan="3">{{ $event['description'] }}</td>
            </tr>
        @endif
    </table>

    <h2>Participation summary</h2>
    <table class="metrics">
        <tr>
            <td><span class="metric-value">{{ $summary['eligible'] }}</span>Eligible registrations</td>
            <td><span class="metric-value">{{ $summary['attended'] }}</span>Distinct attendees</td>
            <td><span class="metric-value">{{ number_format($summary['attendance_rate'], 1) }}%</span>Attendance rate</td>
            <td><span class="metric-value">{{ $summary['evaluation_responses'] }}</span>Evaluation responses</td>
        </tr>
    </table>

    <table>
        <thead>
            <tr>
                <th>Confirmed</th>
                <th>Waitlisted</th>
                <th>Cancelled</th>
                <th>Fee paid</th>
                <th>Evaluation response rate</th>
                <th>Average rating</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>{{ $registration['confirmed'] }}</td>
                <td>{{ $registration['waitlisted'] }}</td>
                <td>{{ $registration['cancelled'] }}</td>
                <td>{{ $registration['fee_paid'] }}</td>
                <td>{{ number_format($summary['evaluation_response_rate'], 1) }}%</td>
                <td>{{ $summary['average_rating'] === null ? 'No ratings' : number_format($summary['average_rating'], 2).' / 5' }}</td>
            </tr>
        </tbody>
    </table>

    <h2>Participant demographics</h2>
    @foreach (['departments' => 'Department', 'courses' => 'Course', 'year_levels' => 'Year level'] as $key => $label)
        <h3>{{ $label }}</h3>
        <table>
            <thead><tr><th>{{ $label }}</th><th>Total</th></tr></thead>
            <tbody>
                @forelse ($demographics[$key] as $row)
                    <tr><td>{{ $row['label'] }}</td><td>{{ $row['total'] }}</td></tr>
                @empty
                    <tr><td colspan="2">No eligible participant data.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endforeach

    <h2>Evaluation results</h2>
    <table>
        <thead><tr><th>Rating criterion</th><th>Average</th><th>Responses</th></tr></thead>
        <tbody>
            @forelse ($evaluation['rating_questions'] as $question)
                <tr>
                    <td>{{ $question['question'] }}</td>
                    <td>{{ number_format($question['average'], 2) }} / 5</td>
                    <td>{{ $question['responses'] }}</td>
                </tr>
            @empty
                <tr><td colspan="3">No rating answers have been submitted.</td></tr>
            @endforelse
        </tbody>
    </table>

    @if ($evaluation['comments'] !== [])
        <h3>Written feedback</h3>
        <table>
            <thead><tr><th>Question</th><th>Comment</th></tr></thead>
            <tbody>
                @foreach ($evaluation['comments'] as $comment)
                    <tr><td>{{ $comment['question'] }}</td><td>{{ $comment['comment'] }}</td></tr>
                @endforeach
            </tbody>
        </table>
    @endif

    @foreach ($sports as $sport)
        <div class="page-break"></div>
        <h2>{{ $sport['sport_type'] }} tournament</h2>
        <p>
            {{ $sport['teams_count'] }} teams ·
            {{ $sport['completed_matches_count'] }}/{{ $sport['matches_count'] }} matches completed ·
            Champion: {{ $sport['champion']['name'] ?? 'Not determined' }}
        </p>

        <h3>Standings</h3>
        <table>
            <thead>
                <tr><th>Rank</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>PF</th><th>PA</th><th>Pts</th></tr>
            </thead>
            <tbody>
                @forelse ($sport['standings'] as $standing)
                    <tr>
                        <td>{{ $standing['rank'] }}</td>
                        <td>{{ $standing['team_name'] }}</td>
                        <td>{{ $standing['played'] }}</td>
                        <td>{{ $standing['wins'] }}</td>
                        <td>{{ $standing['draws'] }}</td>
                        <td>{{ $standing['losses'] }}</td>
                        <td>{{ $standing['points_for'] }}</td>
                        <td>{{ $standing['points_against'] }}</td>
                        <td>{{ $standing['points'] }}</td>
                    </tr>
                @empty
                    <tr><td colspan="9">No teams are available.</td></tr>
                @endforelse
            </tbody>
        </table>

        <h3>Matches</h3>
        <table>
            <thead><tr><th>Phase / round</th><th>Fixture</th><th>Score</th><th>Status</th><th>Schedule</th></tr></thead>
            <tbody>
                @forelse ($sport['matches'] as $match)
                    <tr>
                        <td>{{ str_replace('_', ' ', $match['phase']) }} / {{ $match['round'] }}</td>
                        <td>{{ $match['home_team']['name'] ?? 'TBD' }} vs {{ $match['away_team']['name'] ?? 'TBD' }}</td>
                        <td>{{ $match['home_score'] ?? '–' }} - {{ $match['away_score'] ?? '–' }}</td>
                        <td>{{ str_replace('_', ' ', $match['status']) }}</td>
                        <td>{{ $match['scheduled_at'] ?? 'Not scheduled' }}{{ $match['venue'] ? ' · '.$match['venue'] : '' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="5">No matches are available.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endforeach

    @if ($cultural['disciplines'] !== [])
        <h2>Cultural competition metadata</h2>
        <p class="notice">{{ $cultural['message'] }}</p>
        <table>
            <thead><tr><th>Type</th><th>Venue</th><th>Schedule</th></tr></thead>
            <tbody>
                @foreach ($cultural['disciplines'] as $discipline)
                    <tr>
                        <td>{{ $discipline['cultural_type'] }}</td>
                        <td>{{ $discipline['venue'] ?? 'Not set' }}</td>
                        <td>{{ $discipline['schedule'] ?? 'Not set' }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <p class="footer">Generated {{ $generatedAt->format('F j, Y g:i A') }} · CSPC EventHub</p>
</body>
</html>
