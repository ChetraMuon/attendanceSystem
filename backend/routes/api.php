<?php

use App\Http\Controllers\ActivityLogController;
use App\Http\Controllers\AssignmentTitleController;
use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\AvatarController;
use App\Http\Controllers\CompanyIpController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DepartmentController;
use App\Http\Controllers\FieldWorkController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OfficeController;
use App\Http\Controllers\OrganizationUserController;
use App\Http\Controllers\PermissionController;
use App\Http\Controllers\PermissionRequestController;
use App\Http\Controllers\ReferenceDataController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\StaffController;
use App\Http\Controllers\StaffPositionController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json([
    'success' => true,
    'message' => 'Attendance API is running.',
    'data' => [
        'app' => config('app.name'),
        'time' => now()->toIso8601String(),
        'timezone' => config('app.timezone'),
    ],
]));

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');

Route::middleware(['auth:sanctum', 'active'])->group(function () {
    // Session / profile
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/change-password', [AuthController::class, 'changePassword']);
    Route::put('/profile', [AuthController::class, 'updateProfile']);
    Route::post('/profile/avatar', [AvatarController::class, 'store']);
    Route::delete('/profile/avatar', [AvatarController::class, 'destroy']);
    Route::get('/users/{user}/avatar', [AvatarController::class, 'show']);

    Route::get('/reference-data', [ReferenceDataController::class, 'index']);
    Route::get('/assignment-titles', [AssignmentTitleController::class, 'index']);
    Route::post('/assignment-titles', [AssignmentTitleController::class, 'store']);
    Route::delete('/assignment-titles/{assignmentTitle}', [AssignmentTitleController::class, 'destroy']);
    Route::post('/staff-positions', [StaffPositionController::class, 'store'])->middleware('permission:manage_staff');
    Route::get('/dashboard', [DashboardController::class, 'index'])->middleware('permission:view_dashboard');

    // Notifications
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead']);

    // Departments
    Route::get('/departments', [DepartmentController::class, 'index']);
    Route::get('/departments/{department}', [DepartmentController::class, 'show']);
    Route::post('/departments', [DepartmentController::class, 'store'])->middleware('permission:manage_departments');
    Route::put('/departments/{department}', [DepartmentController::class, 'update'])->middleware('permission:manage_departments');
    Route::delete('/departments/{department}', [DepartmentController::class, 'destroy'])->middleware('permission:manage_departments');

    // Offices
    Route::get('/offices', [OfficeController::class, 'index']);
    Route::get('/offices/{office}', [OfficeController::class, 'show']);
    Route::post('/offices', [OfficeController::class, 'store'])->middleware('permission:manage_offices');
    Route::put('/offices/{office}', [OfficeController::class, 'update'])->middleware('permission:manage_offices');
    Route::delete('/offices/{office}', [OfficeController::class, 'destroy'])->middleware('permission:manage_offices');

    // Staff accounts
    Route::middleware('permission:manage_staff')->group(function () {
        Route::get('/staff', [StaffController::class, 'index']);
        Route::post('/staff', [StaffController::class, 'store']);
        Route::get('/staff/{user}', [StaffController::class, 'show']);
        Route::put('/staff/{user}', [StaffController::class, 'update']);
        Route::delete('/staff/{user}', [StaffController::class, 'destroy']);
        Route::post('/staff/{user}/reset-password', [StaffController::class, 'resetPassword']);
        Route::post('/staff/{user}/toggle-active', [StaffController::class, 'toggleActive']);
    });

    // Department users
    Route::prefix('department-users')->middleware('permission:manage_department_users')->group(function () {
        Route::get('/', [OrganizationUserController::class, 'index'])->defaults('level', 'department');
        Route::post('/', [OrganizationUserController::class, 'store'])->defaults('level', 'department');
        Route::get('/{user}', [OrganizationUserController::class, 'show'])->defaults('level', 'department');
        Route::put('/{user}', [OrganizationUserController::class, 'update'])->defaults('level', 'department');
        Route::delete('/{user}', [OrganizationUserController::class, 'destroy'])->defaults('level', 'department');
        Route::post('/{user}/reset-password', [OrganizationUserController::class, 'resetPassword'])->defaults('level', 'department');
        Route::post('/{user}/toggle-active', [OrganizationUserController::class, 'toggleActive'])->defaults('level', 'department');
    });

    // Office users
    Route::prefix('office-users')->middleware('permission:manage_office_users')->group(function () {
        Route::get('/', [OrganizationUserController::class, 'index'])->defaults('level', 'office');
        Route::post('/', [OrganizationUserController::class, 'store'])->defaults('level', 'office');
        Route::get('/{user}', [OrganizationUserController::class, 'show'])->defaults('level', 'office');
        Route::put('/{user}', [OrganizationUserController::class, 'update'])->defaults('level', 'office');
        Route::delete('/{user}', [OrganizationUserController::class, 'destroy'])->defaults('level', 'office');
        Route::post('/{user}/reset-password', [OrganizationUserController::class, 'resetPassword'])->defaults('level', 'office');
        Route::post('/{user}/toggle-active', [OrganizationUserController::class, 'toggleActive'])->defaults('level', 'office');
    });

    // Roles and permissions
    Route::middleware('permission:manage_roles')->group(function () {
        Route::get('/roles', [RoleController::class, 'index']);
        Route::post('/roles', [RoleController::class, 'store']);
        Route::get('/roles/{role}', [RoleController::class, 'show']);
        Route::put('/roles/{role}', [RoleController::class, 'update']);
        Route::delete('/roles/{role}', [RoleController::class, 'destroy']);
        Route::post('/roles/{role}/permissions', [RoleController::class, 'syncPermissions']);
        Route::put('/roles/{role}/permissions', [RoleController::class, 'syncPermissions']);
        Route::get('/permissions', [PermissionController::class, 'index']);
    });

    // Attendance
    Route::get('/attendance/status', [AttendanceController::class, 'status']);
    Route::post('/attendance/check-in', [AttendanceController::class, 'checkIn']);
    Route::post('/attendance/check-out', [AttendanceController::class, 'checkOut']);
    Route::get('/attendance/history', [AttendanceController::class, 'history'])->middleware('permission:view_attendance');
    Route::get('/attendance/today', [AttendanceController::class, 'today'])->middleware('permission:view_attendance');
    Route::get('/attendance/reports', [ReportController::class, 'attendance'])->middleware('permission:view_reports');

    // Permission requests
    Route::get('/permission-requests', [PermissionRequestController::class, 'index'])->middleware('permission:view_permission_requests');
    Route::post('/permission-requests', [PermissionRequestController::class, 'store'])->middleware('permission:submit_permission_requests');
    Route::get('/permission-requests/{permissionRequest}', [PermissionRequestController::class, 'show'])->middleware('permission:view_permission_requests');
    Route::get('/permission-requests/{permissionRequest}/photos/{photo}', [PermissionRequestController::class, 'photo'])->middleware('permission:view_permission_requests');
    Route::put('/permission-requests/{permissionRequest}/approve', [PermissionRequestController::class, 'approve'])->middleware('permission:approve_permission_requests');
    Route::put('/permission-requests/{permissionRequest}/reject', [PermissionRequestController::class, 'reject'])->middleware('permission:approve_permission_requests');

    // Field work
    Route::get('/field-work', [FieldWorkController::class, 'index'])->middleware('permission:view_field_work');
    Route::post('/field-work', [FieldWorkController::class, 'store'])->middleware('permission:submit_field_work');
    Route::get('/field-work/{fieldWork}', [FieldWorkController::class, 'show'])->middleware('permission:view_field_work');
    Route::get('/field-work/{fieldWork}/photos/{photo}', [FieldWorkController::class, 'photo'])->middleware('permission:view_field_work');
    Route::put('/field-work/{fieldWork}/approve', [FieldWorkController::class, 'approve'])->middleware('permission:approve_field_work');
    Route::put('/field-work/{fieldWork}/reject', [FieldWorkController::class, 'reject'])->middleware('permission:approve_field_work');
    Route::put('/field-work/{fieldWork}/confirm', [FieldWorkController::class, 'confirm']);

    // Company IP addresses
    Route::middleware('permission:manage_company_ips')->group(function () {
        Route::get('/company-ips', [CompanyIpController::class, 'index']);
        Route::post('/company-ips', [CompanyIpController::class, 'store']);
        Route::get('/company-ips/{companyIp}', [CompanyIpController::class, 'show']);
        Route::put('/company-ips/{companyIp}', [CompanyIpController::class, 'update']);
        Route::delete('/company-ips/{companyIp}', [CompanyIpController::class, 'destroy']);
    });

    // Reports and exports
    Route::prefix('reports')->middleware('permission:view_reports')->group(function () {
        Route::get('/attendance', [ReportController::class, 'attendance']);
        Route::get('/daily', [ReportController::class, 'daily']);
        Route::get('/monthly', [ReportController::class, 'monthly']);
        Route::get('/yearly', [ReportController::class, 'yearly']);
        Route::get('/staff/{user}', [ReportController::class, 'staff']);
    });
    Route::get('/reports/export/pdf', [ReportController::class, 'exportPdf'])->middleware('permission:export_reports');
    Route::get('/reports/export/excel', [ReportController::class, 'exportExcel'])->middleware('permission:export_reports');

    // Activity trail
    Route::get('/activity-logs', [ActivityLogController::class, 'index'])->middleware('permission:view_activity_logs');
});
