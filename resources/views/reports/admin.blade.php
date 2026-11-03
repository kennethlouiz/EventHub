<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>EventHub System Report</title>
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
        .brand-bar {
            background: #0f172a;
            color: #ffffff;
            padding: 16px 20px;
            border-radius: 8px;
            margin-bottom: 20px;
        }
        .brand-title {
            font-size: 20px;
            font-weight: bold;
            margin: 0 0 4px;
            letter-spacing: -0.5px;
            color: #ffffff;
        }
        .brand-sub {
            font-size: 10px;
            color: #94a3b8;
            margin: 0;
        }
        .timestamp-badge {
            float: right;
            background: #1e293b;
            padding: 4px 10px;
            border-radius: 4px;
            font-size: 9px;
            color: #38bdf8;
            border: 1px solid #334155;
            text-align: right;
        }
        .clear { clear: both; }

        h2 {
            font-size: 12px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin: 18px 0 8px;
            padding-bottom: 4px;
            border-bottom: 2px solid #e2e8f0;
        }

        /* KPI Cards Grid using table for DomPDF compatibility */
        .kpi-table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 6px;
            margin-bottom: 14px;
        }
        .kpi-card {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 10px 12px;
            vertical-align: top;
            width: 25%;
        }
        .kpi-card.highlight {
            background: #f0f9ff;
            border-color: #bae6fd;
        }
        .kpi-label {
            font-size: 8px;
            font-weight: bold;
            text-transform: uppercase;
            color: #64748b;
            letter-spacing: 0.5px;
            margin-bottom: 4px;
            display: block;
        }
        .kpi-value {
            font-size: 18px;
            font-weight: bold;
            color: #0f172a;
            display: block;
            margin-bottom: 2px;
        }
        .kpi-sub {
            font-size: 8px;
            color: #94a3b8;
            display: block;
        }

        /* Data Tables */
        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
            font-size: 8.5px;
        }
        table.data-table th {
            background: #f1f5f9;
            color: #334155;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 7.5px;
            letter-spacing: 0.5px;
            padding: 6px 8px;
            border: 1px solid #cbd5e1;
            text-align: left;
        }
        table.data-table td {
            padding: 5px 8px;
            border: 1px solid #e2e8f0;
            vertical-align: middle;
        }
        table.data-table tr:nth-child(even) td {
            background: #f8fafc;
        }

        /* Two columns layout */
        .cols-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
        }
        .cols-table td.col-left {
            width: 49%;
            vertical-align: top;
            padding-right: 1%;
        }
        .cols-table td.col-right {
            width: 49%;
            vertical-align: top;
            padding-left: 1%;
        }

        .badge {
            display: inline-block;
            padding: 2px 6px;
            font-size: 7.5px;
            font-weight: bold;
            border-radius: 3px;
            text-transform: capitalize;
        }
        .badge-published { background: #dbeafe; color: #1e40af; }
        .badge-ongoing { background: #dcfce7; color: #166534; }
        .badge-completed { background: #f1f5f9; color: #475569; }
        .badge-draft { background: #fef9c3; color: #854d0e; }
        .badge-cancelled { background: #fee2e2; color: #991b1b; }

        .progress-bar {
            background: #e2e8f0;
            border-radius: 3px;
            height: 6px;
            width: 100%;
            overflow: hidden;
            display: inline-block;
            vertical-align: middle;
        }
        .progress-fill {
            background: #2563eb;
            height: 100%;
            border-radius: 3px;
        }

        .footer {
            margin-top: 24px;
            padding-top: 10px;
            border-top: 1px solid #e2e8f0;
            font-size: 8px;
            color: #94a3b8;
            text-align: center;
        }
        .page-break {
            page-break-before: always;
        }
    </style>
</head>
<body>
    <div class="brand-bar">
        <div class="timestamp-badge">
            Generated: {{ $generatedAt->format('M d, Y h:i A') }}<br>
            Campus Administration
        </div>
        <div class="brand-title">CSPC EventHub</div>
        <div class="brand-sub">Platform-Wide Reports &amp; Analytics</div>
        <div class="clear"></div>
    </div>

    <h2>Executive Overview</h2>
    <table class="kpi-table">
        <tr>
            <td class="kpi-card highlight">
                <span class="kpi-label">Students Registered</span>
                <span class="kpi-value">{{ number_format($summary['total_students']) }}</span>
                <span class="kpi-sub">{{ $summary['student_profile_completion_rate'] }}% Profile Completion</span>
            </td>
            <td class="kpi-card">
                <span class="kpi-label">Campus Organizations</span>
                <span class="kpi-value">{{ number_format($summary['total_organizations']) }}</span>
                <span class="kpi-sub">{{ $summary['approved_organizations'] }} Approved · {{ $summary['active_orgs_rate'] }}% Active</span>
            </td>
            <td class="kpi-card">
                <span class="kpi-label">Events Created</span>
                <span class="kpi-value">{{ number_format($summary['total_events']) }}</span>
                <span class="kpi-sub">{{ $competitionOverview['sport_events'] + $competitionOverview['cultural_events'] }} Competition Events</span>
            </td>
            <td class="kpi-card highlight">
                <span class="kpi-label">Total Registrations</span>
                <span class="kpi-value">{{ number_format($summary['total_registrations']) }}</span>
                <span class="kpi-sub">{{ $summary['confirmed_registrations'] }} Confirmed · {{ $summary['waitlisted_registrations'] }} Waitlisted</span>
            </td>
        </tr>
        <tr>
            <td class="kpi-card">
                <span class="kpi-label">Cancelled Registrations</span>
                <span class="kpi-value">{{ number_format($summary['cancelled_registrations']) }}</span>
                <span class="kpi-sub">Withdrawn sign-ups</span>
            </td>
            <td class="kpi-card">
                <span class="kpi-label">Profile Completion</span>
                <span class="kpi-value">{{ $summary['student_profile_completion_rate'] }}%</span>
                <span class="kpi-sub">Student accounts</span>
            </td>
            <td class="kpi-card">
                <span class="kpi-label">Evaluations Completed</span>
                <span class="kpi-value">{{ number_format($summary['total_evaluations']) }}</span>
                <span class="kpi-sub">Student Feedback Forms</span>
            </td>
            <td class="kpi-card highlight">
                <span class="kpi-label">Satisfaction Rating</span>
                <span class="kpi-value">{{ $summary['average_rating'] !== null ? number_format($summary['average_rating'], 2).' / 5.0' : 'N/A' }}</span>
                <span class="kpi-sub">Overall Platform Score</span>
            </td>
        </tr>
    </table>

    <table class="cols-table">
        <tr>
            <td class="col-left">
                <h2>Students by Academic Department</h2>
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Department</th>
                            <th style="width: 50px; text-align: right;">Students</th>
                            <th style="width: 55px; text-align: right;">Share</th>
                        </tr>
                    </thead>
                    <tbody>
                        @php $totalStudents = max(1, $summary['total_students']); $deptHex = ['CEA' => '#64748b', 'CHS' => '#a855f7', 'CCS' => '#eab308', 'CTHBM' => '#16a34a', 'CTDE' => '#2563eb', 'CAS' => '#dc2626', 'BUHI' => '#db2777']; @endphp
                        @forelse ($studentsByDepartment as $dept)
                            @php $pct = round(($dept['total'] / $totalStudents) * 100, 1); @endphp
                            <tr>
                                <td><span style="display:inline-block;width:8px;height:8px;background:{{ $deptHex[$dept['code']] ?? '#3b82f6' }};"></span> <strong>{{ $dept['label'] }}</strong> ({{ $dept['code'] }})</td>
                                <td style="text-align: right;">{{ number_format($dept['total']) }}</td>
                                <td style="text-align: right;">{{ $pct }}%</td>
                            </tr>
                        @empty
                            <tr><td colspan="3" style="text-align: center; color: #94a3b8;">No student department data.</td></tr>
                        @endforelse
                    </tbody>
                </table>
            </td>
            <td class="col-right">
                <h2>Events by Category</h2>
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Category</th>
                            <th style="width: 50px; text-align: right;">Events</th>
                            <th style="width: 55px; text-align: right;">Share</th>
                        </tr>
                    </thead>
                    <tbody>
                        @php $totalEvents = max(1, $summary['total_events']); @endphp
                        @forelse ($eventsByCategory as $cat)
                            @php $pct = round(($cat['total'] / $totalEvents) * 100, 1); @endphp
                            <tr>
                                <td><strong style="text-transform: capitalize;">{{ $cat['category'] }}</strong></td>
                                <td style="text-align: right;">{{ number_format($cat['total']) }}</td>
                                <td style="text-align: right;">{{ $pct }}%</td>
                            </tr>
                        @empty
                            <tr><td colspan="3" style="text-align: center; color: #94a3b8;">No event categories recorded.</td></tr>
                        @endforelse
                    </tbody>
                </table>
            </td>
        </tr>
    </table>

    <h2>Registration Growth ({{ $growthFilter['label'] }})</h2>
    <table class="data-table">
        <thead>
            <tr>
                <th>Month</th>
                <th style="width: 90px; text-align: right;">Registrations</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($registrationGrowth as $point)
                <tr>
                    <td>{{ \Carbon\Carbon::createFromFormat('Y-m', $point['month'])->format('F Y') }}</td>
                    <td style="text-align: right;">{{ number_format($point['total']) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="cols-table">
        <tr>
            <td class="col-left">
                <h2>Registrations by Status</h2>
                <table class="data-table">
                    <tbody>
                        @foreach ($registrationsByStatus as $row)
                            <tr><td>{{ $row['label'] }}</td><td style="text-align: right;">{{ number_format($row['total']) }}</td></tr>
                        @endforeach
                    </tbody>
                </table>
            </td>
            <td class="col-right">
                <h2>Registrations by Department</h2>
                <table class="data-table">
                    <tbody>
                        @forelse ($registrationsByDepartment as $row)
                            <tr><td>{{ $row['label'] }} ({{ $row['code'] }})</td><td style="text-align: right;">{{ number_format($row['total']) }}</td></tr>
                        @empty
                            <tr><td style="text-align: center; color: #94a3b8;">No data.</td></tr>
                        @endforelse
                    </tbody>
                </table>
            </td>
        </tr>
    </table>

    <table class="cols-table">
        <tr>
            <td class="col-left">
                <h2>Competitions</h2>
                <table class="data-table">
                    <tbody>
                        <tr><td>Sport events</td><td style="text-align: right;">{{ $competitionOverview['sport_events'] }}</td></tr>
                        <tr><td>Sport teams</td><td style="text-align: right;">{{ $competitionOverview['sport_teams'] }}</td></tr>
                        <tr><td>Cultural events</td><td style="text-align: right;">{{ $competitionOverview['cultural_events'] }}</td></tr>
                        <tr><td>Cultural entries</td><td style="text-align: right;">{{ $competitionOverview['cultural_entries'] }}</td></tr>
                        <tr><td>Finalized cultural contests</td><td style="text-align: right;">{{ $competitionOverview['finalized_cultural'] }}</td></tr>
                    </tbody>
                </table>
            </td>
            <td class="col-right">
                <h2>Evaluation Ratings</h2>
                <table class="data-table">
                    <tbody>
                        @foreach ($ratingDistribution as $row)
                            <tr><td>{{ $row['rating'] }} star</td><td style="text-align: right;">{{ $row['total'] }}</td></tr>
                        @endforeach
                    </tbody>
                </table>
            </td>
        </tr>
    </table>

    <h2>Organizations</h2>
    <table class="data-table">
        <tbody>
            @foreach ($organizationBreakdown['statuses'] as $row)
                <tr><td>{{ $row['label'] }}</td><td style="text-align: right;">{{ $row['total'] }}</td></tr>
            @endforeach
            @foreach ($organizationBreakdown['affiliations'] as $row)
                <tr><td>{{ $row['label'] }}</td><td style="text-align: right;">{{ $row['total'] }}</td></tr>
            @endforeach
        </tbody>
    </table>

    <h2>Top Events by Registrations</h2>
    <table class="data-table">
        <thead>
            <tr><th>Event</th><th>Organizer</th><th style="text-align: right;">Registrations</th><th style="text-align: right;">Fill Rate</th></tr>
        </thead>
        <tbody>
            @forelse ($topEvents as $event)
                <tr>
                    <td><strong>{{ $event['title'] }}</strong></td>
                    <td>{{ $event['organization_name'] }}</td>
                    <td style="text-align: right;">{{ $event['registrations_count'] }}</td>
                    <td style="text-align: right;">{{ $event['fill_rate'] !== null ? $event['fill_rate'].'%' : 'No limit' }}</td>
                </tr>
            @empty
                <tr><td colspan="4" style="text-align: center; color: #94a3b8;">No registrations yet.</td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="page-break"></div>

    <h2>Top Organizations (Output &amp; Engagement)</h2>    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 35px;">Rank</th>
                <th>Organization Name</th>
                <th style="width: 70px; text-align: center;">Events Hosted</th>
                <th style="width: 90px; text-align: center;">Total Registrations</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($topOrganizations as $idx => $org)
                <tr>
                    <td style="font-weight: bold; color: #64748b;">#{{ $idx + 1 }}</td>
                    <td><strong>{{ $org['name'] }}</strong></td>
                    <td style="text-align: center;">{{ number_format($org['events_count']) }}</td>
                    <td style="text-align: center;">{{ number_format($org['registrations_count']) }}</td>
                </tr>
            @empty
                <tr><td colspan="4" style="text-align: center; color: #94a3b8;">No organization records available.</td></tr>
            @endforelse
        </tbody>
    </table>

    <h2>Recent Event Performance &amp; Engagement</h2>
    <table class="data-table">
        <thead>
            <tr>
                <th>Event Title</th>
                <th style="width: 70px;">Category</th>
                <th>Organizer</th>
                <th style="width: 60px;">Status</th>
                <th style="width: 70px;">Schedule</th>
                <th style="width: 55px; text-align: center;">Registrations</th>
                <th style="width: 55px; text-align: center;">Attended</th>
                <th style="width: 55px; text-align: right;">Turnout</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($recentEventPerformance as $event)
                <tr>
                    <td><strong>{{ $event['title'] }}</strong></td>
                    <td style="text-transform: capitalize;">{{ $event['category'] }}</td>
                    <td>{{ $event['organization_name'] }}</td>
                    <td>
                        <span class="badge badge-{{ $event['status'] }}">{{ $event['status'] }}</span>
                    </td>
                    <td>{{ $event['start_datetime'] ? \Carbon\Carbon::parse($event['start_datetime'])->format('M d, Y') : 'TBA' }}</td>
                    <td style="text-align: center;">{{ number_format($event['registrations_count']) }}</td>
                    <td style="text-align: center;">{{ number_format($event['attendances_count']) }}</td>
                    <td style="text-align: right; font-weight: bold;">{{ $event['attendance_rate'] }}%</td>
                </tr>
            @empty
                <tr><td colspan="8" style="text-align: center; color: #94a3b8;">No events have been recorded yet.</td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="footer">
        Confidential Document · CSPC EventHub Management Information System · Printed {{ $generatedAt->format('F j, Y g:i A') }}
    </div>
</body>
</html>
