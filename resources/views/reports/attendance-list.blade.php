<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $event->title }} · Attendance Sheet</title>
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
            margin-bottom: 14px;
        }
        .header h1 {
            color: #ffffff;
            font-size: 17px;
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
            padding: 5px 10px;
            border-radius: 4px;
            font-size: 8.5px;
            text-align: right;
        }
        .clear { clear: both; }

        h2 {
            font-size: 10.5px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin: 12px 0 6px;
            padding-bottom: 4px;
            border-bottom: 2px solid #e2e8f0;
        }

        table.meta-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
            font-size: 8.5px;
        }
        table.meta-table th {
            background: #f1f5f9;
            color: #475569;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 7.5px;
            padding: 5px 8px;
            border: 1px solid #cbd5e1;
            text-align: left;
            width: 13%;
        }
        table.meta-table td {
            padding: 5px 8px;
            border: 1px solid #e2e8f0;
            color: #0f172a;
            font-weight: 600;
            width: 20%;
        }

        table.styled-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
            font-size: 8.5px;
        }
        table.styled-table th {
            background: #f1f5f9;
            color: #334155;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 7.5px;
            letter-spacing: 0.4px;
            padding: 6px 7px;
            border: 1px solid #cbd5e1;
            text-align: left;
        }
        table.styled-table td {
            padding: 7px 7px;
            border: 1px solid #cbd5e1;
            vertical-align: middle;
        }
        table.styled-table tr:nth-child(even) td {
            background: #f8fafc;
        }
        .signature-cell {
            width: 125px;
            height: 22px;
            vertical-align: bottom !important;
        }
        .signature-line {
            border-bottom: 1px solid #94a3b8;
            height: 16px;
            width: 100%;
        }
        .footer {
            margin-top: 18px;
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
            Session: <strong>{{ $filters['session'] }}</strong><br>
            Total Attendees: <strong>{{ count($attendances) }}</strong>
        </div>
        <p class="header-sub" style="color: #38bdf8; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">
            {{ $organization->name }}
        </p>
        <h1>{{ $event->title }} — Attendance Sheet</h1>
        <p class="header-sub">
            {{ $event->start_datetime ? \Carbon\Carbon::parse($event->start_datetime)->format('M d, Y h:i A') : 'Schedule TBA' }}
            @if ($event->venue)
                · {{ $event->venue }}
            @endif
        </p>
        <div class="clear"></div>
    </div>

    <h2>Applied Filter Criteria</h2>
    <table class="meta-table">
        <tr>
            <th>Department</th>
            <td>{{ $filters['department'] }}</td>
            <th>Course / Program</th>
            <td>{{ $filters['course'] }}</td>
            <th>Year &amp; Section</th>
            <td>{{ $filters['year_level'] }} · {{ $filters['section'] }}</td>
        </tr>
    </table>

    <h2>Session Attendance Roster ({{ count($attendances) }})</h2>
    <table class="styled-table">
        <thead>
            <tr>
                <th style="width: 24px; text-align: center;">#</th>
                <th>Student Name</th>
                <th style="width: 72px;">Student No.</th>
                <th>Department</th>
                <th style="width: 65px;">Course</th>
                <th style="width: 42px; text-align: center;">Year</th>
                <th style="width: 42px; text-align: center;">Sec</th>
                @if ($session === null)
                    <th style="width: 65px;">Session</th>
                @endif
                <th style="width: 72px;">Status</th>
                <th style="width: 82px;">Checked-In At</th>
                @if ($includeSignature)
                    <th style="width: 125px; text-align: center;">Signature</th>
                @endif
            </tr>
        </thead>
        <tbody>
            @forelse ($attendances as $index => $row)
                <tr>
                    <td style="text-align: center; color: #64748b; font-weight: bold;">{{ $index + 1 }}</td>
                    <td><strong>{{ $row['name'] }}</strong></td>
                    <td style="font-family: DejaVu Sans Mono, monospace;">{{ $row['student_number'] }}</td>
                    <td>{{ $row['department'] }}</td>
                    <td><strong>{{ $row['course_code'] }}</strong></td>
                    <td style="text-align: center;">{{ $row['year_level'] }}</td>
                    <td style="text-align: center;">{{ $row['section'] }}</td>
                    @if ($session === null)
                        <td>{{ $row['session_name'] }}</td>
                    @endif
                    <td>
                        @if (($row['status'] ?? 'checked_in') === 'late')
                            <strong style="color: #b45309;">{{ $row['status_label'] ?? 'Check-in, Late' }}</strong>
                        @else
                            <strong style="color: #15803d;">{{ $row['status_label'] ?? 'Check-in' }}</strong>
                        @endif
                    </td>
                    <td>{{ $row['checked_in_at'] ? \Carbon\Carbon::parse($row['checked_in_at'])->format('M d, h:i A') : '—' }}</td>
                    @if ($includeSignature)
                        <td class="signature-cell">
                            <div class="signature-line"></div>
                        </td>
                    @endif
                </tr>
            @empty
                <tr>
                    <td colspan="{{ 8 + ($session === null ? 1 : 0) + ($includeSignature ? 1 : 0) }}" style="text-align: center; color: #94a3b8; padding: 14px;">
                        No attendance records match the selected filters.
                    </td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="footer">
        CSPC EventHub · Official Organization Attendance Record · Generated {{ $generatedAt->format('F j, Y g:i A') }}
    </div>
</body>
</html>

