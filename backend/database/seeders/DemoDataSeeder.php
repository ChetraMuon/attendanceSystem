<?php

namespace Database\Seeders;

use App\Models\Attendance;
use App\Models\AttendanceLocation;
use App\Models\CompanyIpAddress;
use App\Models\Department;
use App\Models\FieldWorkRequest;
use App\Models\Office;
use App\Models\PermissionRequest;
use App\Models\RequestApproval;
use App\Models\Role;
use App\Models\StaffProfile;
use App\Models\User;
use App\Notifications\AppNotification;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class DemoDataSeeder extends Seeder
{
    private const PASSWORD = 'Password@123';

    public function run(): void
    {
        $departments = [
            'HQ' => Department::updateOrCreate(['code' => 'HQ'], [
                'name' => 'Head Office',
                'description' => 'Executive, administration and human resources teams.',
                'email' => 'headoffice@attendance.test',
                'phone' => '+63 2 8555 0100',
                'address' => '100 Ayala Avenue, Makati City',
                'is_active' => true,
            ]),
            'FIN' => Department::updateOrCreate(['code' => 'FIN'], [
                'name' => 'Finance',
                'description' => 'Accounting, payroll and treasury operations.',
                'email' => 'finance@attendance.test',
                'phone' => '+63 2 8555 0200',
                'address' => '88 Bonifacio High Street, Taguig City',
                'is_active' => true,
            ]),
            'OPS' => Department::updateOrCreate(['code' => 'OPS'], [
                'name' => 'Operations',
                'description' => 'Warehouse, logistics and field operations.',
                'email' => 'operations@attendance.test',
                'phone' => '+63 2 8555 0300',
                'address' => '12 Quezon Avenue, Quezon City',
                'is_active' => true,
            ]),
        ];

        $offices = [
            'HQ-MAIN' => Office::updateOrCreate(['code' => 'HQ-MAIN'], [
                'department_id' => $departments['HQ']->id,
                'name' => 'HQ Main Office',
                'address' => '100 Ayala Avenue',
                'city' => 'Makati City',
                'latitude' => 14.5547,
                'longitude' => 121.0244,
                'phone' => '+63 2 8555 0101',
                'email' => 'main@attendance.test',
                'work_start_time' => '08:00:00',
                'work_end_time' => '17:00:00',
                'is_active' => true,
            ]),
            'HQ-ANNEX' => Office::updateOrCreate(['code' => 'HQ-ANNEX'], [
                'department_id' => $departments['HQ']->id,
                'name' => 'HQ Annex',
                'address' => '22 Legazpi Street',
                'city' => 'Makati City',
                'latitude' => 14.5567,
                'longitude' => 121.0182,
                'phone' => '+63 2 8555 0102',
                'email' => 'annex@attendance.test',
                'work_start_time' => '08:00:00',
                'work_end_time' => '17:00:00',
                'is_active' => true,
            ]),
            'FIN-DT' => Office::updateOrCreate(['code' => 'FIN-DT'], [
                'department_id' => $departments['FIN']->id,
                'name' => 'Finance Downtown',
                'address' => '88 Bonifacio High Street',
                'city' => 'Taguig City',
                'latitude' => 14.5509,
                'longitude' => 121.0489,
                'phone' => '+63 2 8555 0201',
                'email' => 'downtown.finance@attendance.test',
                'work_start_time' => '08:30:00',
                'work_end_time' => '17:30:00',
                'is_active' => true,
            ]),
            'FIN-NORTH' => Office::updateOrCreate(['code' => 'FIN-NORTH'], [
                'department_id' => $departments['FIN']->id,
                'name' => 'Finance North',
                'address' => '7 North Avenue',
                'city' => 'Quezon City',
                'latitude' => 14.6760,
                'longitude' => 121.0437,
                'phone' => '+63 2 8555 0202',
                'email' => 'north.finance@attendance.test',
                'work_start_time' => '08:00:00',
                'work_end_time' => '17:00:00',
                'is_active' => true,
            ]),
            'OPS-WH' => Office::updateOrCreate(['code' => 'OPS-WH'], [
                'department_id' => $departments['OPS']->id,
                'name' => 'Operations Warehouse',
                'address' => '12 Quezon Avenue',
                'city' => 'Quezon City',
                'latitude' => 14.6302,
                'longitude' => 121.0023,
                'phone' => '+63 2 8555 0301',
                'email' => 'warehouse@attendance.test',
                'work_start_time' => '07:00:00',
                'work_end_time' => '16:00:00',
                'is_active' => true,
            ]),
        ];

        $roles = Role::whereIn('slug', ['super-admin', 'department-manager', 'office-manager', 'staff'])->get()->keyBy('slug');

        $admin = $this->makeUser(
            'Alexandra Cruz',
            'admin@attendance.test',
            'admin',
            User::LEVEL_ADMIN,
            null,
            null,
            'ADM-0001',
            'System Administrator',
            $roles['super-admin']
        );

        $departmentUser = $this->makeUser(
            'Benjamin Reyes',
            'department@attendance.test',
            'department',
            User::LEVEL_DEPARTMENT,
            $departments['HQ']->id,
            null,
            'DPT-0001',
            'Department Manager',
            $roles['department-manager']
        );

        $officeUsers = [];
        $officeUserSpecs = [
            ['HQ-MAIN', 'Catherine Flores', 'office@attendance.test', 'office', 'OFC-0001'],
            ['HQ-ANNEX', 'Dominic Aquino', 'office.annex@attendance.test', 'office.annex', 'OFC-0002'],
            ['FIN-DT', 'Elaine Navarro', 'office.finance@attendance.test', 'office.finance', 'OFC-0003'],
            ['FIN-NORTH', 'Francisco Tan', 'office.north@attendance.test', 'office.north', 'OFC-0004'],
            ['OPS-WH', 'Gloria Padilla', 'office.operations@attendance.test', 'office.operations', 'OFC-0005'],
        ];

        foreach ($officeUserSpecs as [$officeCode, $name, $email, $username, $employeeCode]) {
            $office = $offices[$officeCode];
            $officeUsers[$officeCode] = $this->makeUser(
                $name,
                $email,
                $username,
                User::LEVEL_OFFICE,
                $office->department_id,
                $office->id,
                $employeeCode,
                'Office Manager',
                $roles['office-manager']
            );
        }

        $staffSpecs = [
            ['Maria Santos', 'staff@attendance.test', 'staff', 'HQ-MAIN', 'STF-0001', 'Senior Accounts Specialist', '2019-04-15'],
            ['Juan dela Cruz', 'juan.staff@attendance.test', 'juan.staff', 'HQ-MAIN', 'STF-0002', 'HR Officer', '2020-02-03'],
            ['Ana Reyes', 'ana.staff@attendance.test', 'ana.staff', 'HQ-MAIN', 'STF-0003', 'Executive Assistant', '2021-08-16'],
            ['Carlo Garcia', 'carlo.staff@attendance.test', 'carlo.staff', 'HQ-ANNEX', 'STF-0004', 'Recruitment Associate', '2022-01-10'],
            ['Liza Mendoza', 'liza.staff@attendance.test', 'liza.staff', 'HQ-ANNEX', 'STF-0005', 'Training Coordinator', '2018-11-05'],
            ['Paulo Ramos', 'paulo.staff@attendance.test', 'paulo.staff', 'FIN-DT', 'STF-0006', 'Accountant', '2017-06-19'],
            ['Grace Lim', 'grace.staff@attendance.test', 'grace.staff', 'FIN-DT', 'STF-0007', 'Payroll Specialist', '2020-09-01'],
            ['Mark Villanueva', 'mark.staff@attendance.test', 'mark.staff', 'FIN-NORTH', 'STF-0008', 'Treasury Analyst', '2023-03-13'],
            ['Sofia Cruz', 'sofia.staff@attendance.test', 'sofia.staff', 'OPS-WH', 'STF-0009', 'Warehouse Supervisor', '2016-07-04'],
            ['Daniel Bautista', 'daniel.staff@attendance.test', 'daniel.staff', 'OPS-WH', 'STF-0010', 'Logistics Coordinator', '2021-10-18'],
        ];

        $staffUsers = [];
        foreach ($staffSpecs as [$name, $email, $username, $officeCode, $employeeCode, $designation, $joinDate]) {
            $office = $offices[$officeCode];
            $user = $this->makeUser(
                $name,
                $email,
                $username,
                User::LEVEL_STAFF,
                $office->department_id,
                $office->id,
                $employeeCode,
                $designation,
                $roles['staff'],
                $joinDate
            );

            StaffProfile::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'employee_code' => $employeeCode,
                    'designation' => $designation,
                    'join_date' => $joinDate,
                    'city' => $office->city,
                    'emergency_contact_name' => 'HR Helpdesk',
                    'emergency_contact_phone' => '+63 2 8555 0199',
                ]
            );

            $staffUsers[] = $user->fresh(['office', 'department']);
        }

        $this->seedAuthorizedIps($admin, $offices);
        $this->seedAttendance($staffUsers, $offices);
        $this->seedRequests($staffUsers, $departmentUser, array_values($officeUsers));
        $this->seedNotifications($departmentUser, array_values($officeUsers), $staffUsers);
    }

    private function makeUser(
        string $name,
        string $email,
        string $username,
        string $level,
        ?int $departmentId,
        ?int $officeId,
        ?string $employeeCode,
        ?string $jobTitle,
        Role $role,
        ?string $joinDate = null
    ): User {
        $user = User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'username' => $username,
                'password' => Hash::make(self::PASSWORD),
                'level' => $level,
                'department_id' => $departmentId,
                'office_id' => $officeId,
                'employee_code' => $employeeCode,
                'job_title' => $jobTitle,
                'phone' => '+63 917 555 '.str_pad((string) random_int(1000, 9999), 4, '0', STR_PAD_LEFT),
                'is_active' => true,
                'email_verified_at' => now(),
                'last_login_at' => null,
            ]
        );

        $user->roles()->sync([$role->id]);
        $user->unsetRelation('roles')->unsetRelation('directPermissions');

        return $user;
    }

    private function seedAuthorizedIps(User $admin, array $offices): void
    {
        $rules = [
            ['Localhost (development)', '127.0.0.1', null, null, 'Allow check-in from the Docker host during local testing.'],
            ['IPv6 localhost (development)', '::1', null, null, 'Allow check-in from the Docker host during local testing.'],
            ['Demo private LAN', '192.168.0.0/16', null, null, 'Demo rule for office LAN testing. Remove in production.'],
            ['Demo private network 10.x', '10.0.0.0/8', null, null, 'Demo rule for VPN/office testing. Remove in production.'],
            ['Docker bridge (demo)', '172.16.0.0/12', null, null, 'Docker published-port traffic may arrive through the bridge network. Remove in production.'],
            ['Head Office corporate NAT', '203.0.113.0/24', null, $offices['HQ-MAIN']->id, 'Replace with the real public office IP.'],
            ['Finance public office IP', '198.51.100.10', $offices['FIN-DT']->id, null, 'Example single static public IP.'],
        ];

        foreach ($rules as [$label, $ip, $officeId, $departmentId, $notes]) {
            CompanyIpAddress::updateOrCreate(
                ['label' => $label],
                [
                    'ip_address' => $ip,
                    'office_id' => $officeId,
                    'department_id' => $departmentId,
                    'created_by' => $admin->id,
                    'is_active' => true,
                    'notes' => $notes,
                ]
            );
        }
    }

    private function seedAttendance(array $staffUsers, array $offices): void
    {
        $today = now()->startOfDay();
        $start = $today->copy()->subDays(29);

        foreach ($staffUsers as $index => $staff) {
            $office = $staff->office ?: $offices['HQ-MAIN'];

            for ($date = $start->copy(); $date->lte($today); $date->addDay()) {
                if ($date->isWeekend()) {
                    continue;
                }

                if ($index === 0 && $date->isToday()) {
                    // Keep the primary demo staff account free to try check-in today.
                    continue;
                }

                $seed = ($index * 7 + (int) $date->format('z')) % 10;
                if ($seed < 2) {
                    continue;
                }

                if ($date->isToday() && in_array($index, [2, 6], true)) {
                    // Ana is on approved leave and Grace is on approved field work.
                    continue;
                }

                $isLate = $seed === 2 || $seed === 3;
                $checkIn = $date->copy()->setTimeFromTimeString($office->work_start_time ?: '08:00:00');

                if ($date->isToday()) {
                    $checkIn = now()->subMinutes(25 + ($index * 9));
                } else {
                    $checkIn = $checkIn->addMinutes($isLate ? 35 + ($index % 20) : -10 + ($index % 12));
                }

                $lateMinutes = $checkIn->greaterThan(
                    $date->copy()->setTimeFromTimeString($office->work_start_time ?: '08:00:00')->addMinutes(10)
                )
                    ? (int) $date->copy()->setTimeFromTimeString($office->work_start_time ?: '08:00:00')->addMinutes(10)->diffInMinutes($checkIn)
                    : 0;

                $checkOut = null;
                $worked = 0;

                if (! $date->isToday()) {
                    $checkOut = $date->copy()->setTimeFromTimeString($office->work_end_time ?: '17:00:00')->addMinutes($index % 40);
                    $worked = max(0, (int) $checkIn->diffInMinutes($checkOut));
                } elseif (now()->hour >= 13 && $index % 3 === 0) {
                    $checkOut = now()->subMinutes(10);
                    $worked = max(0, (int) $checkIn->diffInMinutes($checkOut));
                }

                $attendance = Attendance::updateOrCreate(
                    ['user_id' => $staff->id, 'attendance_date' => $date->toDateString()],
                    [
                        'department_id' => $staff->department_id,
                        'office_id' => $staff->office_id,
                        'check_in_at' => $checkIn,
                        'check_out_at' => $checkOut,
                        'check_in_ip' => '127.0.0.1',
                        'check_out_ip' => $checkOut ? '127.0.0.1' : null,
                        'status' => $lateMinutes > 0 ? 'late' : 'present',
                        'late_minutes' => $lateMinutes,
                        'worked_minutes' => $worked,
                    ]
                );

                $lat = (float) ($office->latitude ?: 14.5547) + (mt_rand(-300, 300) / 100000);
                $lng = (float) ($office->longitude ?: 121.0244) + (mt_rand(-300, 300) / 100000);

                AttendanceLocation::updateOrCreate(
                    ['attendance_id' => $attendance->id, 'type' => 'check_in'],
                    [
                        'ip_address' => '127.0.0.1',
                        'latitude' => $lat,
                        'longitude' => $lng,
                        'accuracy' => 12.5,
                        'address' => $office->name.', '.$office->city,
                    ]
                );

                if ($checkOut) {
                    AttendanceLocation::updateOrCreate(
                        ['attendance_id' => $attendance->id, 'type' => 'check_out'],
                        [
                            'ip_address' => '127.0.0.1',
                            'latitude' => $lat,
                            'longitude' => $lng,
                            'accuracy' => 14.0,
                            'address' => $office->name.', '.$office->city,
                        ]
                    );
                }
            }
        }
    }

    private function seedRequests(array $staffUsers, User $departmentUser, array $officeUsers): void
    {
        $officeUser = $officeUsers[0];
        $today = now()->toDateString();

        $pendingPermission = PermissionRequest::updateOrCreate(
            [
                'user_id' => $staffUsers[1]->id,
                'reason' => 'Bank appointment',
            ],
            [
                'department_id' => $staffUsers[1]->department_id,
                'office_id' => $staffUsers[1]->office_id,
                'type' => 'personal',
                'request_date' => $today,
                'start_time' => '13:00:00',
                'end_time' => '15:30:00',
                'description' => 'I need to visit the bank to finalize documents for a housing loan.',
                'status' => PermissionRequest::STATUS_PENDING,
                'latitude' => 14.5547,
                'longitude' => 121.0244,
                'accuracy' => 10.0,
                'location_address' => 'HQ Main Office, Makati City',
                'submitted_at' => now()->subHours(3),
            ]
        );

        $approvedPermission = PermissionRequest::updateOrCreate(
            [
                'user_id' => $staffUsers[2]->id,
                'reason' => 'Medical check-up',
            ],
            [
                'department_id' => $staffUsers[2]->department_id,
                'office_id' => $staffUsers[2]->office_id,
                'type' => 'sick',
                'request_date' => $today,
                'start_time' => '08:00:00',
                'end_time' => '17:00:00',
                'description' => 'Annual medical check-up with supporting medical certificate.',
                'status' => PermissionRequest::STATUS_APPROVED,
                'latitude' => 14.5547,
                'longitude' => 121.0244,
                'accuracy' => 8.0,
                'location_address' => 'HQ Main Office, Makati City',
                'submitted_at' => now()->subDay(),
                'reviewed_by' => $officeUser->id,
                'reviewed_at' => now()->subHours(20),
                'review_comment' => 'Approved. Please submit the medical certificate on your return.',
            ]
        );

        $rejectedPermission = PermissionRequest::updateOrCreate(
            [
                'user_id' => $staffUsers[0]->id,
                'reason' => 'Personal errand',
            ],
            [
                'department_id' => $staffUsers[0]->department_id,
                'office_id' => $staffUsers[0]->office_id,
                'type' => 'personal',
                'request_date' => now()->subDays(4)->toDateString(),
                'start_time' => '09:00:00',
                'end_time' => '12:00:00',
                'description' => 'Personal errand during work hours.',
                'status' => PermissionRequest::STATUS_REJECTED,
                'latitude' => 14.5547,
                'longitude' => 121.0244,
                'accuracy' => 11.0,
                'location_address' => 'HQ Main Office, Makati City',
                'submitted_at' => now()->subDays(5),
                'reviewed_by' => $officeUser->id,
                'reviewed_at' => now()->subDays(4),
                'review_comment' => 'Rejected due to overlapping critical month-end processing. Please reschedule.',
            ]
        );

        $pendingFieldWork = FieldWorkRequest::updateOrCreate(
            [
                'user_id' => $staffUsers[3]->id,
                'title' => 'Client onboarding visit',
            ],
            [
                'department_id' => $staffUsers[3]->department_id,
                'office_id' => $staffUsers[3]->office_id,
                'destination' => 'Client site · BGC Corporate Center, Taguig',
                'work_date' => $today,
                'start_time' => '09:00:00',
                'expected_end_time' => '12:00:00',
                'description' => 'Meet the client to collect signed onboarding documents and verify site requirements.',
                'status' => FieldWorkRequest::STATUS_PENDING,
                'latitude' => 14.5532,
                'longitude' => 121.0475,
                'accuracy' => 9.0,
                'location_address' => 'BGC Corporate Center, Taguig',
                'submitted_at' => now()->subHours(2),
            ]
        );

        $approvedFieldWork = FieldWorkRequest::updateOrCreate(
            [
                'user_id' => $staffUsers[6]->id,
                'title' => 'Payroll bank coordination',
            ],
            [
                'department_id' => $staffUsers[6]->department_id,
                'office_id' => $staffUsers[6]->office_id,
                'destination' => 'Payroll partner bank · Ortigas',
                'work_date' => $today,
                'start_time' => '08:00:00',
                'expected_end_time' => '17:00:00',
                'description' => 'Coordinate payroll release and collect signed bank documents.',
                'status' => FieldWorkRequest::STATUS_APPROVED,
                'latitude' => 14.5876,
                'longitude' => 121.0610,
                'accuracy' => 12.0,
                'location_address' => 'Ortigas Center, Pasig City',
                'submitted_at' => now()->subDay(),
                'reviewed_by' => $officeUser->id,
                'reviewed_at' => now()->subHours(18),
                'review_comment' => 'Approved. Keep your phone available and update the office upon completion.',
            ]
        );

        $this->attachDemoPhoto($pendingPermission);
        $this->attachDemoPhoto($approvedPermission);
        $this->attachDemoPhoto($pendingFieldWork);

        RequestApproval::firstOrCreate([
            'requestable_type' => PermissionRequest::class,
            'requestable_id' => $approvedPermission->id,
            'action' => 'approved',
        ], [
            'approver_id' => $officeUser->id,
            'comment' => 'Approved. Please submit the medical certificate on your return.',
        ]);

        RequestApproval::firstOrCreate([
            'requestable_type' => PermissionRequest::class,
            'requestable_id' => $rejectedPermission->id,
            'action' => 'rejected',
        ], [
            'approver_id' => $officeUser->id,
            'comment' => 'Rejected due to overlapping critical month-end processing.',
        ]);

        RequestApproval::firstOrCreate([
            'requestable_type' => FieldWorkRequest::class,
            'requestable_id' => $approvedFieldWork->id,
            'action' => 'approved',
        ], [
            'approver_id' => $officeUser->id,
            'comment' => 'Approved. Keep your phone available.',
        ]);
    }

    private function attachDemoPhoto(PermissionRequest|FieldWorkRequest $request): void
    {
        if ($request->photos()->exists()) {
            return;
        }

        $path = 'demo-evidence/'.Str::random(24).'.jpg';
        $bytes = $this->demoImageBytes();
        Storage::disk('local')->put($path, $bytes);

        $request->photos()->create([
            'path' => $path,
            'original_name' => 'supporting-evidence.jpg',
            'mime_type' => 'image/jpeg',
            'size' => strlen($bytes),
        ]);
    }

    private function demoImageBytes(): string
    {
        if (function_exists('imagecreatetruecolor')) {
            $width = 800;
            $height = 450;
            $image = imagecreatetruecolor($width, $height);

            for ($y = 0; $y < $height; $y++) {
                $ratio = $y / $height;
                $color = imagecolorallocate(
                    $image,
                    (int) (15 + 20 * $ratio),
                    (int) (45 + 65 * $ratio),
                    (int) (120 + 80 * $ratio)
                );
                imageline($image, 0, $y, $width, $y, $color);
            }

            $white = imagecolorallocate($image, 255, 255, 255);
            $soft = imagecolorallocate($image, 191, 219, 254);
            imagestring($image, 5, 40, 50, 'ATTENDANCEHUB', $white);
            imagestring($image, 4, 40, 120, 'DEMO SUPPORTING EVIDENCE', $soft);
            imagestring($image, 3, 40, 170, 'Uploaded with GPS coordinates and submission timestamp.', $soft);
            imagestring($image, 2, 40, 380, 'This image is generated automatically for demonstration data.', $soft);

            ob_start();
            imagejpeg($image, null, 82);
            $bytes = (string) ob_get_clean();
            imagedestroy($image);

            return $bytes;
        }

        return base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
    }

    private function seedNotifications(User $departmentUser, array $officeUsers, array $staffUsers): void
    {
        $notifications = [
            [
                'id' => '11111111-1111-4111-8111-111111111111',
                'notifiable_type' => User::class,
                'notifiable_id' => $officeUsers[0]->id,
                'title' => 'New permission request',
                'message' => 'Juan dela Cruz submitted a permission request for today.',
                'url' => '/permission-requests',
                'type' => 'request_submitted',
                'read_at' => null,
            ],
            [
                'id' => '22222222-2222-4222-8222-222222222222',
                'notifiable_type' => User::class,
                'notifiable_id' => $officeUsers[0]->id,
                'title' => 'New field work request',
                'message' => 'Carlo Garcia submitted a field work request for today.',
                'url' => '/field-work',
                'type' => 'request_submitted',
                'read_at' => null,
            ],
            [
                'id' => '33333333-3333-4333-8333-333333333333',
                'notifiable_type' => User::class,
                'notifiable_id' => $departmentUser->id,
                'title' => 'Pending request review',
                'message' => 'There are permission requests waiting for office review.',
                'url' => '/permission-requests',
                'type' => 'request_submitted',
                'read_at' => null,
            ],
            [
                'id' => '44444444-4444-4444-8444-444444444444',
                'notifiable_type' => User::class,
                'notifiable_id' => $staffUsers[0]->id,
                'title' => 'Permission request rejected',
                'message' => 'Your personal errand request was rejected. Please review the comment.',
                'url' => '/permission-requests',
                'type' => 'request_rejected',
                'read_at' => null,
            ],
        ];

        foreach ($notifications as $notification) {
            $notification['data'] = json_encode([
                'title' => $notification['title'],
                'message' => $notification['message'],
                'url' => $notification['url'],
                'type' => $notification['type'],
            ]);
            $notification['type'] = AppNotification::class;
            unset($notification['title'], $notification['message'], $notification['url']);
            $notification['created_at'] = now()->subHours(random_int(1, 20));
            $notification['updated_at'] = now();

            DB::table('notifications')->updateOrInsert(['id' => $notification['id']], $notification);
        }

        $admin = User::where('level', User::LEVEL_ADMIN)->first();
        if ($admin && DB::table('activity_logs')->where('action', 'system.seeded')->doesntExist()) {
            DB::table('activity_logs')->insert([
                'user_id' => $admin->id,
                'action' => 'system.seeded',
                'description' => 'Demo organization and attendance data seeded.',
                'ip_address' => '127.0.0.1',
                'user_agent' => 'Seeder',
                'properties' => json_encode(['environment' => app()->environment()]),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
