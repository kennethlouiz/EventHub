<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $event->title }} · Participants List</title>
    <style>
        @page {
            margin: 28px 32px;
        }
        body {
            color: #1e293b;
            font-family: DejaVu Sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 8.5px;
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
            width: 12%;
        }
        table.meta-table td {
            padding: 5px 8px;
            border: 1px solid #e2e8f0;
            color: #0f172a;
            font-weight: 600;
            width: 21%;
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
            width: 120px;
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
            Filter: <strong>{{ $filters['status'] }}</strong><br>
            Total Participants: <strong>{{ count($participants) }}</strong>
        </div>
        <p class="header-sub" style="color: #38bdf8; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">
            {{ $organization->name }}
        </p>
        <h1>{{ $event->title }} — Participants Roster</h1>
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

    <h2>Participants List ({{ count($participants) }})</h2>
    <table class="styled-table">
        <thead>
            <tr>
                <th style="width: 24px; text-align: center;">#</th>
                <th>Student Name</th>
                <th style="width: 72px;">Student No.</th>
                <th>Department</th>
                <th style="width: 65px;">Course</th>
                <th style="width: 40px; text-align: center;">Year</th>
                <th style="width: 38px; text-align: center;">Sec</th>
                <th style="width: 72px;">Attendance</th>
                @if ($hasEventFee)
                    <th style="width: 82px;">Payment</th>
                @endif
                @if ($includeSignature)
                    <th style="width: 120px; text-align: center;">Signature</th>
                @endif
            </tr>
        </thead>
        <tbody>
            @forelse ($participants as $index => $row)
                <tr>
                    <td style="text-align: center; color: #64748b; font-weight: bold;">{{ $index + 1 }}</td>
                    <td><strong>{{ $row['name'] }}</strong></td>
                    <td style="font-family: DejaVu Sans Mono, monospace;">{{ $row['student_number'] }}</td>
                    <td>{{ $row['department'] }}</td>
                    <td><strong>{{ $row['course_code'] }}</strong></td>
                    <td style="text-align: center;">{{ $row['year_level'] }}</td>
                    <td style="text-align: center;">{{ $row['section'] }}</td>
                    <td>
                        @if ($row['has_attended'])
                            @if (($row['attendance_status'] ?? 'checked_in') === 'late')
                                <strong style="color: #b45309;">{{ $row['attendance_status_label'] ?? 'Check-in, Late' }}</strong>
                            @else
                                <strong style="color: #15803d;">{{ $row['attendance_status_label'] ?? 'Check-in' }}</strong>
                            @endif
                        @elseif (strtolower($row['status']) === 'cancelled')
                            <span style="color: #b91c1c;">Cancelled</span>
                        @else
                            <span style="color: #64748b;">{{ $row['status'] }}</span>
                        @endif
                    </td>
                    @if ($hasEventFee)
                        <td>
                            <strong>{{ $row['payment_status'] }}</strong>
                            @if (!empty($row['payment_remarks']))
                                <br><span style="font-size: 7.5px; color: #64748b;">{{ $row['payment_remarks'] }}</span>
                            @endif
                        </td>
                    @endif
                    @if ($includeSignature)
                        <td class="signature-cell">
                            <div class="signature-line"></div>
                        </td>
                    @endif
                </tr>
            @empty
                <tr>
                    <td colspan="{{ 8 + ($hasEventFee ? 1 : 0) + ($includeSignature ? 1 : 0) }}" style="text-align: center; color: #94a3b8; padding: 14px;">
                        No participants match the selected filters.
                    </td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="footer">
        CSPC EventHub · Official Organization Participant Roster · Generated {{ $generatedAt->format('F j, Y g:i A') }}
    </div>
</body>
</html>

