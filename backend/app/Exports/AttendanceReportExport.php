<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithHeadings;

class AttendanceReportExport implements FromArray, ShouldAutoSize, WithHeadings
{
    public function __construct(private readonly array $report)
    {
    }

    /**
     * @return array<int, array<int, mixed>>
     */
    public function array(): array
    {
        $meta = $this->report['meta'];
        $summary = $this->report['summary'];
        $rows = [];

        $rows[] = ['Report', 'Attendance Report'];
        $rows[] = ['Period', $meta['date_from'].' to '.$meta['date_to']];
        $rows[] = ['Scope', $meta['scope']];
        $rows[] = ['Generated', $meta['generated_at']];
        $rows[] = [];

        $rows[] = ['SUMMARY', ''];
        $rows[] = ['Total staff', $summary['total_staff']];
        $rows[] = ['Present (employee-days)', $summary['present']];
        $rows[] = ['Late (employee-days)', $summary['late']];
        $rows[] = ['Absent (employee-days)', $summary['absent']];
        $rows[] = ['Approved leave requests', $summary['on_leave']];
        $rows[] = ['Approved field work requests', $summary['field_work']];
        $rows[] = ['Checked out', $summary['checked_out']];
        $rows[] = ['Attendance rate (%)', $summary['attendance_rate']];
        $rows[] = ['Total hours', $summary['total_hours']];
        $rows[] = ['Average hours', $summary['average_hours']];
        $rows[] = [];

        $rows[] = ['DAILY BREAKDOWN', ''];
        foreach ($this->report['daily'] as $day) {
            $rows[] = [
                $day['date'],
                'Present: '.$day['present'].' | Late: '.$day['late'].' | Absent: '.$day['absent'].' | Leave: '.$day['on_leave'].' | Field: '.$day['field_work'],
                $day['present'],
                $day['late'],
                $day['absent'],
                $day['on_leave'],
                $day['field_work'],
                $day['checked_out'],
                $day['rate'],
            ];
        }
        $rows[] = [];

        $rows[] = ['BY DEPARTMENT', ''];
        foreach ($this->report['by_department'] as $department) {
            $rows[] = [$department['name'], $department['staff'].' staff', $department['present'], $department['late'], '', '', '', $department['hours'], $department['rate']];
        }
        $rows[] = [];

        $rows[] = ['BY OFFICE', ''];
        foreach ($this->report['by_office'] as $office) {
            $rows[] = [$office['name'], $office['staff'].' staff', $office['present'], $office['late'], '', '', '', $office['hours'], $office['rate']];
        }
        $rows[] = [];

        $rows[] = ['BY STAFF', ''];
        foreach ($this->report['by_staff'] as $staff) {
            $rows[] = [
                $staff['name'],
                $staff['employee_code'].' | '.$staff['position'].' | '.$staff['department'].' | '.$staff['office'],
                $staff['present'],
                $staff['late'],
                $staff['absent'],
                $staff['leave_days'],
                $staff['field_days'],
                $staff['hours'],
                $staff['rate'],
            ];
        }

        return $rows;
    }

    /**
     * @return array<int, string>
     */
    public function headings(): array
    {
        return ['Section / Name', 'Details', 'Present', 'Late', 'Absent', 'Leave', 'Field Work', 'Hours', 'Rate (%)'];
    }
}
