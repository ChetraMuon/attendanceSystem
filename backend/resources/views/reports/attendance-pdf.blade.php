<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>{{ $title }}</title>
    <style>
        @page { margin: 24px 28px; }
        * { box-sizing: border-box; }
        body { font-family: DejaVu Sans, sans-serif; color: #0f172a; font-size: 10px; line-height: 1.4; }
        .header { border-bottom: 3px solid #0c8442; padding-bottom: 12px; margin-bottom: 16px; }
        .brand { font-size: 20px; font-weight: bold; color: #096837; letter-spacing: -0.3px; }
        .subtitle { color: #64748b; font-size: 11px; margin-top: 2px; }
        .meta { float: right; text-align: right; color: #475569; font-size: 9px; }
        .clear { clear: both; }
        .summary { width: 100%; border-collapse: separate; border-spacing: 6px; margin: 0 -6px 14px; }
        .summary td { background: #ecfdf3; border-radius: 6px; padding: 8px 10px; width: 16.66%; vertical-align: top; }
        .summary .value { font-size: 16px; font-weight: bold; color: #0c8442; }
        .summary .label { color: #64748b; text-transform: uppercase; font-size: 7px; letter-spacing: .5px; }
        h2 { font-size: 12px; color: #096837; margin: 16px 0 6px; }
        table.data { width: 100%; border-collapse: collapse; }
        table.data th { background: #0c8442; color: white; text-align: left; padding: 6px; font-size: 8px; text-transform: uppercase; letter-spacing: .3px; }
        table.data td { border-bottom: 1px solid #e2e8f0; padding: 5px 6px; }
        table.data tr:nth-child(even) td { background: #f6fbf8; }
        .text-right { text-align: right; }
        .muted { color: #64748b; }
        .footer { position: fixed; bottom: 0; left: 0; right: 0; border-top: 1px solid #e2e8f0; padding-top: 6px; color: #94a3b8; font-size: 8px; }
        .two-col { width: 100%; }
        .two-col td { width: 50%; vertical-align: top; padding-right: 12px; }
    </style>
</head>
<body>
    <div class="header">
        <div class="meta">
            <strong>{{ $report['meta']['date_from'] }}</strong> to <strong>{{ $report['meta']['date_to'] }}</strong><br>
            Scope: {{ $report['meta']['scope'] }}<br>
            Generated: {{ \Illuminate\Support\Carbon::parse($report['meta']['generated_at'])->format('M d, Y H:i') }}
        </div>
        <div class="brand">{{ config('app.name', 'AttendanceHub') }}</div>
        <div class="subtitle">Attendance Report · {{ $report['meta']['working_days'] }} working day(s)</div>
        <div class="clear"></div>
    </div>

    <table class="summary">
        <tr>
            <td><div class="value">{{ $report['summary']['total_staff'] }}</div><div class="label">Total Staff</div></td>
            <td><div class="value">{{ $report['summary']['present'] }}</div><div class="label">Present Days</div></td>
            <td><div class="value">{{ $report['summary']['late'] }}</div><div class="label">Late Days</div></td>
            <td><div class="value">{{ $report['summary']['absent'] }}</div><div class="label">Absent Days</div></td>
            <td><div class="value">{{ $report['summary']['attendance_rate'] }}%</div><div class="label">Attendance Rate</div></td>
            <td><div class="value">{{ $report['summary']['total_hours'] }}h</div><div class="label">Total Hours</div></td>
        </tr>
    </table>

    <h2>Daily Breakdown</h2>
    <table class="data">
        <thead>
            <tr>
                <th>Date</th><th>Present</th><th>Late</th><th>Absent</th><th>On Leave</th><th>Field Work</th><th>Checked Out</th><th class="text-right">Rate</th>
            </tr>
        </thead>
        <tbody>
            @foreach($report['daily'] as $day)
                <tr>
                    <td>{{ \Illuminate\Support\Carbon::parse($day['date'])->format('D, M d Y') }}</td>
                    <td>{{ $day['is_weekend'] ? '—' : $day['present'] }}</td>
                    <td>{{ $day['late'] }}</td>
                    <td>{{ $day['absent'] }}</td>
                    <td>{{ $day['on_leave'] }}</td>
                    <td>{{ $day['field_work'] }}</td>
                    <td>{{ $day['checked_out'] }}</td>
                    <td class="text-right">{{ $day['rate'] === null ? '—' : $day['rate'].'%' }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    @if(count($report['by_department']))
    <h2>Department Comparison</h2>
    <table class="data">
        <thead><tr><th>Department</th><th>Staff</th><th>Present</th><th>Late</th><th>Hours</th><th class="text-right">Attendance Rate</th></tr></thead>
        <tbody>
            @foreach($report['by_department'] as $department)
                <tr>
                    <td>{{ $department['name'] }}</td>
                    <td>{{ $department['staff'] }}</td>
                    <td>{{ $department['present'] }}</td>
                    <td>{{ $department['late'] }}</td>
                    <td>{{ $department['hours'] }}</td>
                    <td class="text-right">{{ $department['rate'] }}%</td>
                </tr>
            @endforeach
        </tbody>
    </table>
    @endif

    @if(count($report['by_office']))
    <h2>Office Comparison</h2>
    <table class="data">
        <thead><tr><th>Office</th><th>Staff</th><th>Present</th><th>Late</th><th>Hours</th><th class="text-right">Attendance Rate</th></tr></thead>
        <tbody>
            @foreach($report['by_office'] as $office)
                <tr>
                    <td>{{ $office['name'] }}</td>
                    <td>{{ $office['staff'] }}</td>
                    <td>{{ $office['present'] }}</td>
                    <td>{{ $office['late'] }}</td>
                    <td>{{ $office['hours'] }}</td>
                    <td class="text-right">{{ $office['rate'] }}%</td>
                </tr>
            @endforeach
        </tbody>
    </table>
    @endif

    <h2>Staff Summary</h2>
    <table class="data">
        <thead><tr><th>Staff</th><th>Employee ID</th><th>Position</th><th>Office</th><th>Present</th><th>Late</th><th>Absent</th><th>Leave</th><th>Field</th><th class="text-right">Hours</th><th class="text-right">Rate</th></tr></thead>
        <tbody>
            @foreach($report['by_staff'] as $staff)
                <tr>
                    <td>{{ $staff['name'] }}</td>
                    <td>{{ $staff['employee_code'] }}</td>
                    <td>{{ $staff['position'] ?? '—' }}</td>
                    <td>{{ $staff['office'] ?? '—' }}</td>
                    <td>{{ $staff['present'] }}</td>
                    <td>{{ $staff['late'] }}</td>
                    <td>{{ $staff['absent'] }}</td>
                    <td>{{ $staff['leave_days'] }}</td>
                    <td>{{ $staff['field_days'] }}</td>
                    <td class="text-right">{{ $staff['hours'] }}</td>
                    <td class="text-right">{{ $staff['rate'] }}%</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="footer">
        Generated by {{ config('app.name', 'AttendanceHub') }} · Confidential — for authorized personnel only · Exported by {{ $actor->name }}
    </div>
</body>
</html>
