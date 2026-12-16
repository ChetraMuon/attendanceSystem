<?php

namespace App\Http\Controllers;

use App\Exports\AttendanceReportExport;
use App\Models\User;
use App\Services\ActivityLogger;
use App\Services\ReportService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Maatwebsite\Excel\Facades\Excel;

class ReportController extends Controller
{
    public function __construct(private readonly ReportService $reports)
    {
    }

    public function attendance(Request $request)
    {
        [$from, $to, $filters] = $this->range($request);

        return $this->success($this->reports->attendanceReport($request->user(), $from, $to, $filters));
    }

    public function daily(Request $request)
    {
        $date = $request->filled('date') ? Carbon::parse($request->date('date')) : now();
        $filters = $this->filters($request);

        return $this->success($this->reports->attendanceReport($request->user(), $date->copy(), $date->copy(), $filters));
    }

    public function monthly(Request $request)
    {
        $month = $request->filled('month') ? Carbon::parse($request->string('month')->toString().'-01') : now();
        $filters = $this->filters($request);

        return $this->success($this->reports->attendanceReport(
            $request->user(),
            $month->copy()->startOfMonth(),
            $month->copy()->endOfMonth(),
            $filters
        ));
    }

    public function yearly(Request $request)
    {
        $year = (int) ($request->integer('year') ?: now()->year);

        if ($year < 2000 || $year > 2100) {
            return $this->error('Invalid year.', 422);
        }

        $filters = $this->filters($request);

        return $this->success($this->reports->attendanceReport(
            $request->user(),
            Carbon::create($year, 1, 1)->startOfDay(),
            Carbon::create($year, 12, 31)->startOfDay(),
            $filters
        ));
    }

    public function staff(Request $request, User $user)
    {
        abort_unless($user->level === User::LEVEL_STAFF, 404);
        $this->authorize('view', $user);

        $from = $request->filled('date_from') ? Carbon::parse($request->date('date_from')) : now()->startOfMonth();
        $to = $request->filled('date_to') ? Carbon::parse($request->date('date_to')) : now();

        if ($from->gt($to)) {
            return $this->error('The start date must be before or equal to the end date.', 422);
        }

        if ($from->diffInDays($to) > 366) {
            return $this->error('The maximum report range is 366 days.', 422);
        }

        return $this->success($this->reports->individualReport($request->user(), $user->load(['department', 'office']), $from, $to));
    }

    public function exportPdf(Request $request)
    {
        [$from, $to, $filters] = $this->range($request);
        $actor = $request->user();
        $report = $this->reports->attendanceReport($actor, $from, $to, $filters);

        ActivityLogger::log('report.exported', 'Exported attendance report PDF ('.$from->toDateString().' to '.$to->toDateString().')', null, [
            'format' => 'pdf',
        ]);

        $pdf = Pdf::loadView('reports.attendance-pdf', [
            'report' => $report,
            'actor' => $actor,
            'title' => 'Attendance Report',
        ])->setPaper('a4', 'landscape');

        return $pdf->download('attendance-report-'.$from->format('Ymd').'-'.$to->format('Ymd').'.pdf');
    }

    public function exportExcel(Request $request)
    {
        [$from, $to, $filters] = $this->range($request);
        $actor = $request->user();
        $report = $this->reports->attendanceReport($actor, $from, $to, $filters);

        ActivityLogger::log('report.exported', 'Exported attendance report Excel ('.$from->toDateString().' to '.$to->toDateString().')', null, [
            'format' => 'xlsx',
        ]);

        return Excel::download(
            new AttendanceReportExport($report),
            'attendance-report-'.$from->format('Ymd').'-'.$to->format('Ymd').'.xlsx'
        );
    }

    /**
     * @return array{0: Carbon, 1: Carbon, 2: array<string, mixed>}
     */
    private function range(Request $request): array
    {
        $from = $request->filled('date_from') ? Carbon::parse($request->date('date_from')) : now()->startOfMonth();
        $to = $request->filled('date_to') ? Carbon::parse($request->date('date_to')) : now();

        $from = $from->startOfDay();
        $to = $to->startOfDay();

        abort_if($from->gt($to), 422, 'The start date must be before or equal to the end date.');
        abort_if($from->diffInDays($to) > 366, 422, 'The maximum report range is 366 days.');

        return [$from, $to, $this->filters($request)];
    }

    /**
     * @return array<string, mixed>
     */
    private function filters(Request $request): array
    {
        return [
            'department_id' => $request->filled('department_id') ? $request->integer('department_id') : null,
            'office_id' => $request->filled('office_id') ? $request->integer('office_id') : null,
            'user_id' => $request->filled('user_id') ? $request->integer('user_id') : null,
            'staff_position_id' => $request->filled('staff_position_id') ? $request->integer('staff_position_id') : null,
            'status' => $request->filled('status') ? $request->string('status')->toString() : null,
        ];
    }
}
