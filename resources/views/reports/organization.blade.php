<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $organization->name }} Dashboard Report</title>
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

        /* KPI Cards */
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

        /* Table Styling */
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

        .badge {
            display: inline-block;
            padding: 2px 6px;
            font-size: 8px;
            font-weight: bold;
            border-radius: 3px;
            text-transform: capitalize;
        }
        .badge-published { background: #dbeafe; color: #1e40af; }
        .badge-ongoing { background: #dcfce7; color: #166534; }
        .badge-completed { background: #f1f5f9; color: #475569; }
        .badge-draft { background: #fef9c3; color: #854d0e; }
        .badge-cancelled { background: #fee2e2; color: #991b1b; }

        .footer {
            margin-top: 20px;
            padding-top: 8px;
            border-top: 1px solid #e2e8f0;
            font-size: 7.5px;
            color: #94a3b8;
            text-align: center;
        }
        .page-break { page-break-before: always; }
    </style>
</head>
<body>
    <div class="header">
        <div class="badge-right">
            Department: {{ $organization->department ?? 'General' }}<br>
            Managed Events: {{ $summary['managed_events'] }}
        </div>
        <p class="header-sub" style="color: #38bdf8; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">{{ $organization->name }}</p>
        <h1>Organization Performance Report</h1>
        <p class="header-sub">Comprehensive Analytics, Event Participation, Attendance &amp; Evaluations</p>
        <div class="clear"></div>
    </div>

    <h2>Executive Overview</h2>
    <table class="metrics-table">
        <tr>
            <td class="metric-cell highlight">
                <span class="metric-label">Total Sign-ups</span>
                <span class="metric-value">{{ number_format($summary['total_registrations']) }}</span>
            </td>
            <td class="metric-cell highlight">
                <span class="metric-label">Confirmed Registrations</span>
                <span class="metric-value">{{ number_format($summary['confirmed_registrations']) }}</span>
            </td>
            <td class="metric-cell highlight">
                <span class="metric-label">Distinct Attendees</span>
                <span class="metric-value">{{ number_format($summary['distinct_attendees']) }}</span>
            </td>
            <td class="metric-cell highlight">
                <span class="metric-label">Attendance Rate</span>
                <span class="metric-value">{{ number_format($summary['attendance_rate'], 1) }}%</span>
            </td>
        </tr>
        <tr>
            <td class="metric-cell">
                <span class="metric-label">Events Managed</span>
                <span class="metric-value">{{ number_format($summary['managed_events']) }}</span>
            </td>
            <td class="metric-cell">
                <span class="metric-label">Eligible Registrations</span>
                <span class="metric-value">{{ number_format($summary['eligible_registrations']) }}</span>
            </td>
            <td class="metric-cell">
                <span class="metric-label">Evaluation Responses</span>
                <span class="metric-value">{{ number_format($summary['evaluation_responses']) }} ({{ number_format($summary['evaluation_response_rate'], 1) }}%)</span>
            </td>
            <td class="metric-cell highlight">
                <span class="metric-label">Average Satisfaction</span>
                <span class="metric-value">{{ $summary['average_rating'] !== null ? number_format($summary['average_rating'], 2).' / 5.0' : 'No ratings' }}</span>
            </td>
        </tr>
    </table>

    <h2>Event Performance Breakdown</h2>
    <table class="styled-table">
        <thead>
            <tr>
                <th>Event Title</th>
                <th style="width: 65px;">Category</th>
                <th style="width: 55px;">Status</th>
                <th style="width: 70px;">Schedule</th>
                <th style="width: 50px; text-align: center;">Sign-ups</th>
                <th style="width: 50px; text-align: center;">Attended</th>
                <th style="width: 55px; text-align: right;">Turnout</th>
                <th style="width: 55px; text-align: right;">Rating</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($rows as $row)
                <tr>
                    <td><strong>{{ $row['title'] }}</strong></td>
                    <td style="text-transform: capitalize;">{{ $row['category'] }}</td>
                    <td>
                        <span class="badge badge-{{ $row['status'] }}">{{ $row['status'] }}</span>
                    </td>
                    <td>{{ $row['start_datetime'] ? \Carbon\Carbon::parse($row['start_datetime'])->format('M d, Y') : 'TBA' }}</td>
                    <td style="text-align: center;">{{ number_format($row['registrations']) }}</td>
                    <td style="text-align: center;">{{ number_format($row['attended']) }}</td>
                    <td style="text-align: right; font-weight: bold;">{{ number_format($row['attendance_rate'], 1) }}%</td>
                    <td style="text-align: right;">{{ $row['average_rating'] !== null ? number_format($row['average_rating'], 2) : '—' }}</td>
                </tr>
            @empty
                <tr><td colspan="8" style="text-align: center; color: #94a3b8;">No events have been organized yet.</td></tr>
            @endforelse
        </tbody>
    </table>

    @if (!empty($registration['departments']))
        <h2>Participant Breakdown by Department</h2>
        <table class="styled-table" style="max-width: 480px;">
            <thead>
                <tr>
                    <th>Department</th>
                    <th style="width: 90px; text-align: center;">Registrations</th>
                    <th style="width: 75px; text-align: right;">Share</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($registration['departments'] as $dept)
                    <tr>
                        <td><strong>{{ $dept['label'] }}</strong></td>
                        <td style="text-align: center;">{{ number_format($dept['total']) }}</td>
                        <td style="text-align: right; font-weight: bold;">
                            {{ $summary['total_registrations'] > 0 ? number_format(($dept['total'] / $summary['total_registrations']) * 100, 1) : '0.0' }}%
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <h2>Evaluation Criterion Summary</h2>
    <table class="styled-table">
        <thead>
            <tr>
                <th>Event</th>
                <th>Evaluation Criterion</th>
                <th style="width: 80px; text-align: center;">Average (of 5)</th>
                <th style="width: 65px; text-align: center;">Responses</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($evaluation['rating_questions'] as $question)
                <tr>
                    <td>{{ $question['event'] }}</td>
                    <td><strong>{{ $question['question'] }}</strong></td>
                    <td style="text-align: center; font-weight: bold;">{{ number_format($question['average'], 2) }} / 5.0</td>
                    <td style="text-align: center;">{{ $question['responses'] }}</td>
                </tr>
            @empty
                <tr><td colspan="4" style="text-align: center; color: #64748b; padding: 8px;">
                    @if (($summary['evaluation_responses'] ?? 0) > 0)
                        {{ $summary['evaluation_responses'] }} evaluation {{ \Illuminate\Support\Str::plural('response', $summary['evaluation_responses']) }} recorded (qualitative or custom format). Detailed feedback is available in the individual event report.
                    @else
                        No evaluation responses recorded.
                    @endif
                </td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="footer">
        CSPC EventHub · Organization Performance Dossier · Generated {{ $generatedAt->format('F j, Y g:i A') }}
    </div>
</body>
</html>
