<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $event['title'] }} Report</title>
    <style>
        @page {
            margin: 28px 32px;
        }
        body {
            color: #1e293b;
            font-family: DejaVu Sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 9px;
            line-height: 1.45;
            background: #ffffff;
        }
        .header {
            background: #0f172a;
            color: #ffffff;
            padding: 16px 20px;
            border-radius: 8px;
            margin-bottom: 18px;
        }
        .header h1 {
            color: #ffffff;
            font-size: 18px;
            font-weight: bold;
            margin: 0 0 4px;
            letter-spacing: -0.3px;
        }
        .header-sub {
            color: #94a3b8;
            font-size: 9.5px;
            margin: 0;
        }
        .badge-right {
            float: right;
            background: #1e293b;
            border: 1px solid #334155;
            color: #38bdf8;
            padding: 4px 10px;
            border-radius: 4px;
            font-size: 8.5px;
            text-align: right;
        }
        .clear { clear: both; }

        h2 {
            font-size: 11.5px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin: 16px 0 8px;
            padding-bottom: 4px;
            border-bottom: 2px solid #e2e8f0;
        }
        h3 {
            color: #475569;
            font-size: 10px;
            font-weight: bold;
            margin: 10px 0 4px;
            text-transform: uppercase;
        }

        /* KPI Metric Cards */
        .metrics-table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 6px;
            margin-bottom: 12px;
        }
        .metric-cell {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 8px 10px;
            vertical-align: top;
            width: 25%;
        }
        .metric-cell.highlight {
            background: #f0fdf4;
            border-color: #bbf7d0;
        }
        .metric-label {
            font-size: 8px;
            font-weight: bold;
            text-transform: uppercase;
            color: #64748b;
            display: block;
            margin-bottom: 3px;
        }
        .metric-value {
            font-size: 16px;
            font-weight: bold;
            color: #0f172a;
            display: block;
        }

        /* Standard Table Styling */
        table.styled-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 12px;
            font-size: 8.5px;
        }
        table.styled-table th {
            background: #f1f5f9;
            color: #334155;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 7.5px;
            letter-spacing: 0.5px;
            padding: 5px 8px;
            border: 1px solid #cbd5e1;
            text-align: left;
        }
        table.styled-table td {
            padding: 5px 8px;
            border: 1px solid #e2e8f0;
            vertical-align: top;
        }
        table.styled-table tr:nth-child(even) td {
            background: #f8fafc;
        }

        /* Split columns */
        .two-cols {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
        }
        .two-cols td {
            width: 32%;
            vertical-align: top;
            padding: 0 4px;
        }

        .notice {
            background: #fffbeb;
            border: 1px solid #fef3c7;
            color: #92400e;
            padding: 6px 10px;
            border-radius: 4px;
            margin-bottom: 8px;
        }
        .badge {
            display: inline-block;
            padding: 2px 6px;
            font-size: 8px;
            font-weight: bold;
            border-radius: 3px;
            text-transform: capitalize;
        }
        .page-break { page-break-before: always; }
        .footer {
            margin-top: 20px;
            padding-top: 8px;
            border-top: 1px solid #e2e8f0;
            font-size: 7.5px;
            color: #94a3b8;
            text-align: center;
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="badge-right">
            {{ ucfirst($event['status']) }}<br>
            {{ $event['category'] }}
            @if ($event['competition_kind'])
                · {{ str_replace('_', ' ', $event['competition_kind']) }}
            @endif
        </div>
        <p class="header-sub" style="color: #38bdf8; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">{{ $organization->name }}</p>
        <h1>{{ $event['title'] }}</h1>
        <p class="header-sub">Event Performance, Attendance &amp; Student Feedback Dossier</p>
        <div class="clear"></div>
    </div>

    <h2>Event Information &amp; Venue</h2>
    <table class="styled-table">
        <tr>
            <th style="width: 15%;">Schedule</th>
            <td style="width: 35%;">{{ $event['start_datetime'] ? \Carbon\Carbon::parse($event['start_datetime'])->format('M d, Y h:i A') : 'Not set' }} to {{ $event['end_datetime'] ? \Carbon\Carbon::parse($event['end_datetime'])->format('M d, Y h:i A') : 'Not set' }}</td>
            <th style="width: 15%;">Venue</th>
            <td style="width: 35%;">{{ $event['venue'] ?? 'Campus Grounds' }}</td>
        </tr>
        @if ($event['description'])
            <tr>
                <th>Description</th>
                <td colspan="3">{{ $event['description'] }}</td>
            </tr>
        @endif
    </table>

    <h2>Participation &amp; Attendance Highlights</h2>
    <table class="metrics-table">
        <tr>
            <td class="metric-cell highlight">
                <span class="metric-label">Eligible Registrations</span>
                <span class="metric-value">{{ number_format($summary['eligible']) }}</span>
            </td>
            <td class="metric-cell highlight">
                <span class="metric-label">Actual Attendees</span>
                <span class="metric-value">{{ number_format($summary['attended']) }}</span>
            </td>
            <td class="metric-cell highlight">
                <span class="metric-label">Attendance Rate</span>
                <span class="metric-value">{{ number_format($summary['attendance_rate'], 1) }}%</span>
            </td>
            <td class="metric-cell">
                <span class="metric-label">Evaluation Responses</span>
                <span class="metric-value">{{ number_format($summary['evaluation_responses']) }} ({{ number_format($summary['evaluation_response_rate'], 1) }}%)</span>
            </td>
        </tr>
    </table>

    <table class="styled-table">
        <thead>
            <tr>
                <th>Confirmed</th>
                <th>Waitlisted</th>
                <th>Cancelled</th>
                <th>Fee Paid</th>
                <th>Evaluation Response Rate</th>
                <th>Average Rating</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td><strong>{{ $registration['confirmed'] }}</strong></td>
                <td>{{ $registration['waitlisted'] }}</td>
                <td>{{ $registration['cancelled'] }}</td>
                <td>{{ $registration['fee_paid'] }}</td>
                <td>{{ number_format($summary['evaluation_response_rate'], 1) }}%</td>
                <td><strong>{{ $summary['average_rating'] === null ? 'No ratings' : number_format($summary['average_rating'], 2).' / 5.0' }}</strong></td>
            </tr>
        </tbody>
    </table>

    <h2>Participant Demographics</h2>
    <table class="two-cols">
        <tr>
            @foreach (['departments' => 'Department', 'courses' => 'Course', 'year_levels' => 'Year Level'] as $key => $label)
                <td>
                    <h3>{{ $label }}</h3>
                    <table class="styled-table">
                        <thead><tr><th>{{ $label }}</th><th style="width: 35px; text-align: right;">Total</th></tr></thead>
                        <tbody>
                            @forelse ($demographics[$key] as $row)
                                <tr><td>{{ $row['label'] }}</td><td style="text-align: right; font-weight: bold;">{{ $row['total'] }}</td></tr>
                            @empty
                                <tr><td colspan="2" style="text-align: center; color: #94a3b8;">No data</td></tr>
                            @endforelse
                        </tbody>
                    </table>
                </td>
            @endforeach
        </tr>
    </table>

    <h2>Evaluation Results &amp; Feedback</h2>
    <table class="styled-table">
        <thead><tr><th>Evaluation Criterion</th><th style="width: 80px; text-align: center;">Average (of 5)</th><th style="width: 65px; text-align: center;">Responses</th></tr></thead>
        <tbody>
            @forelse ($evaluation['rating_questions'] as $question)
                <tr>
                    <td><strong>{{ $question['question'] }}</strong></td>
                    <td style="text-align: center; font-weight: bold;">{{ number_format($question['average'], 2) }} / 5.0</td>
                    <td style="text-align: center;">{{ $question['responses'] }}</td>
                </tr>
            @empty
                <tr><td colspan="3" style="text-align: center; color: #94a3b8;">No rating answers have been submitted.</td></tr>
            @endforelse
        </tbody>
    </table>

    @if ($evaluation['comments'] !== [])
        <h3>Written Feedback &amp; Suggestions</h3>
        <table class="styled-table">
            <thead><tr><th style="width: 30%;">Question</th><th>Student Comment</th></tr></thead>
            <tbody>
                @foreach ($evaluation['comments'] as $comment)
                    <tr><td><strong>{{ $comment['question'] }}</strong></td><td>{{ $comment['comment'] }}</td></tr>
                @endforeach
            </tbody>
        </table>
    @endif

    @foreach ($sports as $sport)
        <div class="page-break"></div>
        <h2>{{ $sport['sport_type'] }} Tournament</h2>
        <p style="color: #64748b; margin-bottom: 8px;">
            {{ $sport['teams_count'] }} teams ·
            {{ $sport['completed_matches_count'] }}/{{ $sport['matches_count'] }} matches completed ·
            Champion: <strong>{{ $sport['champion']['name'] ?? 'Not determined' }}</strong>
        </p>

        <h3>Standings</h3>
        <table class="styled-table">
            <thead>
                <tr><th>Rank</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>PF</th><th>PA</th><th>Pts</th></tr>
            </thead>
            <tbody>
                @forelse ($sport['standings'] as $standing)
                    <tr>
                        <td style="font-weight: bold;">#{{ $standing['rank'] }}</td>
                        <td><strong>{{ $standing['team_name'] }}</strong></td>
                        <td>{{ $standing['played'] }}</td>
                        <td>{{ $standing['wins'] }}</td>
                        <td>{{ $standing['draws'] }}</td>
                        <td>{{ $standing['losses'] }}</td>
                        <td>{{ $standing['points_for'] }}</td>
                        <td>{{ $standing['points_against'] }}</td>
                        <td style="font-weight: bold;">{{ $standing['points'] }}</td>
                    </tr>
                @empty
                    <tr><td colspan="9" style="text-align: center; color: #94a3b8;">No teams are available.</td></tr>
                @endforelse
            </tbody>
        </table>

        <h3>Matches &amp; Results</h3>
        <table class="styled-table">
            <thead><tr><th>Phase / Round</th><th>Fixture</th><th>Score</th><th>Status</th><th>Schedule &amp; Venue</th></tr></thead>
            <tbody>
                @forelse ($sport['matches'] as $match)
                    <tr>
                        <td>{{ str_replace('_', ' ', $match['phase']) }} / {{ $match['round'] }}</td>
                        <td><strong>{{ $match['home_team']['name'] ?? 'TBD' }}</strong> vs <strong>{{ $match['away_team']['name'] ?? 'TBD' }}</strong></td>
                        <td style="font-weight: bold;">{{ $match['home_score'] ?? '–' }} - {{ $match['away_score'] ?? '–' }}</td>
                        <td><span class="badge">{{ str_replace('_', ' ', $match['status']) }}</span></td>
                        <td>{{ $match['scheduled_at'] ?? 'Not scheduled' }}{{ $match['venue'] ? ' · '.$match['venue'] : '' }}</td>
                    </tr>
                @empty
                    <tr><td colspan="5" style="text-align: center; color: #94a3b8;">No matches recorded.</td></tr>
                @endforelse
            </tbody>
        </table>
    @endforeach

    @if ($cultural['disciplines'] !== [])
        <h2>Cultural Competition Results</h2>
        <p class="notice">{{ $cultural['message'] }}</p>
        @foreach ($cultural['disciplines'] as $discipline)
            <div style="margin-top: 14px; margin-bottom: 6px;">
                <span style="font-size: 13px; font-weight: bold; color: #1e293b;">
                    {{ $discipline['cultural_type_label'] ?? $discipline['cultural_type'] }}
                </span>
                <span style="font-size: 11px; color: #64748b; margin-left: 8px;">
                    Venue: {{ $discipline['venue'] ?? 'Not set' }} · Schedule: {{ $discipline['schedule'] ?? 'Not set' }}
                </span>
            </div>

            @if (!empty($discipline['entries']))
                <table class="styled-table">
                    <thead>
                        <tr>
                            <th style="width: 45px;">Rank</th>
                            <th style="width: 75px;">Department</th>
                            <th>Contestant / Performer</th>
                            <th style="width: 70px; text-align: right;">Deductions</th>
                            <th style="width: 75px; text-align: right;">Final Score</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach ($discipline['entries'] as $entry)
                            <tr>
                                <td><strong>{{ $entry['rank'] !== null ? '#' . $entry['rank'] : '—' }}</strong></td>
                                <td>{{ $entry['department'] }}</td>
                                <td>
                                    <strong>{{ $entry['contestant_name'] }}</strong>
                                    @if (!empty($entry['students']))
                                        <br><span style="font-size: 9.5px; color: #64748b;">
                                            {{ implode(', ', array_column($entry['students'], 'name')) }}
                                        </span>
                                    @endif
                                </td>
                                <td style="text-align: right;">
                                    {{ $entry['deductions'] > 0 ? number_format($entry['deductions'], 2) : '0.00' }}
                                </td>
                                <td style="text-align: right;">
                                    <strong>{{ $entry['final_score'] !== null ? number_format($entry['final_score'], 2) : 'Pending' }}</strong>
                                </td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            @else
                <table class="styled-table">
                    <thead><tr><th>Discipline Type</th><th>Venue</th><th>Schedule</th><th>Status</th></tr></thead>
                    <tbody>
                        <tr>
                            <td><strong>{{ $discipline['cultural_type_label'] ?? $discipline['cultural_type'] }}</strong></td>
                            <td>{{ $discipline['venue'] ?? 'Not set' }}</td>
                            <td>{{ $discipline['schedule'] ?? 'Not set' }}</td>
                            <td style="color: #94a3b8; font-style: italic;">No entries recorded</td>
                        </tr>
                    </tbody>
                </table>
            @endif
        @endforeach
    @endif

    <div class="footer">
        CSPC EventHub · Official Organization Event Record · Printed {{ $generatedAt->format('F j, Y g:i A') }}
    </div>
</body>
</html>
