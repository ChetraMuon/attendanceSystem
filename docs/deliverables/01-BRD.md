# Business Requirements Document (BRD)
# ឯកសារតម្រូវការអាជីវកម្ម

| Item | Value |
| --- | --- |
| Product | AttendanceHub — Attendance Tracking & Approval System |
| Document version | 1.0 |
| Date | 2026-12-18 |
| Status | Baseline for MVP review |
| Owner | HR / Operations |
| Technical owner | IT / Super Admin |
| Repository | `ChetraMuon/attendanceSystem` |

## សេចក្តីសង្ខេបជាភាសាខ្មែរ

ឯកសារនេះកំណត់តម្រូវការអាជីវកម្ម (BRD) សម្រាប់ប្រព័ន្ធគ្រប់គ្រងវត្តមាន **AttendanceHub**។ គោលបំណងគឺបង្កើតប្រព័ន្ធតែមួយសម្រាប់កត់ត្រាវត្តមាន ស្នើសុំច្បាប់/ចេញការងារក្រៅការិយាល័យ អនុម័ត រាយការណ៍ និងត្រួតពិនិត្យសកម្មភាពដោយមានសិទ្ធិតាមកម្រិត។ វិសាលភាព MVP រួមមាន៖ ការចូលប្រើប្រាស់ និងសិទ្ធិតាមតួនាទី (RBAC) រចនាសម្ព័ន្ធអង្គភាព និងការិយាល័យ គណនីបុគ្គលិក វត្តមានតាម IP និងកាលវិភាគព្រឹក/ល្ងាច ស្នើសុំច្បាប់ ការងារក្រៅការិយាល័យ របាយការណ៍ PDF/Excel ការជូនដំណឹង កំណត់ហេតុសកម្មភាព និងរូបថតប្រវត្តិរូប។ តួនាទីមាន ៤ កម្រិត៖ Super Admin, Department Head, Office Head/Officer និង Staff។ ច្បាប់សំខាន់ៗរួមមាន ការផ្ទៀងផ្ទាត់ IP របស់ក្រុមហ៊ុន ការលើកលែង IP សម្រាប់ការងារក្រៅការិយាល័យដែលបានអនុម័ត ពេលវេលាអនុញ្ញាត (grace) ១០ នាទី វគ្គព្រឹក/ល្ងាច និងការហាមអនុម័តសំណើរបស់ខ្លួនឯង។

---

## 1. Background and problem statement

Attendance is currently captured and reconciled through manual or disconnected processes. This creates:

- Disputed attendance records and late calculations.
- Slow leave/permission approvals with no reliable audit trail.
- Field work that is not linked to attendance or network authorization.
- Inconsistent reporting across departments and offices.
- Weak enforcement of who may view or approve records.

AttendanceHub centralizes these activities into one role-scoped web application with server-side authorization, IP-verified attendance, approval workflows, evidence attachments, and exportable reports.

## 2. Objectives

| ID | Business objective | Success measure |
| --- | --- | --- |
| OBJ-01 | Digitize attendance capture | 100% of staff attendance recorded in the system for the pilot period |
| OBJ-02 | Enforce office-network attendance | Unauthorized-IP check-ins blocked and logged; zero client-supplied IP trust |
| OBJ-03 | Centralize permission/leave and field work approvals | Every request has status, approver, timestamp, and optional evidence |
| OBJ-04 | Enforce organizational scoping | Staff see self; office sees office; department sees department; admin sees all |
| OBJ-05 | Provide timely reporting | Daily/monthly/yearly reports available and exportable to PDF/Excel |
| OBJ-06 | Maintain accountability | Key actions recorded in an append-only activity log |
| OBJ-07 | Support field work | Approved field assignments created by the staff member's department-level manager grant a same-day attendance IP exemption |
| OBJ-08 | Reduce administrative effort | Managers review requests and attendance from one dashboard |

## 3. Scope

### 3.1 In scope (MVP)

- Web application for desktop and mobile browsers (Framework7 React SPA).
- REST API with bearer-token authentication (Laravel Sanctum).
- Four fixed organization levels: `admin`, `department`, `office`, `staff`.
- Dynamic roles and permissions, plus direct user grants.
- Department and office management, including morning/afternoon schedules.
- Staff accounts, staff profiles, staff positions, and field-work assignment titles.
- Attendance check-in/check-out with:
  - Company IP or CIDR authorization.
  - Two daily sessions (morning and afternoon).
  - Grace period and late-minute calculation.
  - Worked-minute calculation.
  - Approved field-work IP exemption.
- Permission requests (personal, sick, emergency, vacation, other) with photo evidence.
- Field work assignment, staff confirmation, manager approval/rejection.
- Dashboards, daily/monthly/yearly/staff reports, PDF and Excel exports.
- In-app notifications.
- Activity log / audit trail.
- Profile management, password change, avatar upload/remove.
- Docker Compose deployment with MySQL, Nginx, PHP-FPM, and phpMyAdmin.
- Seed data and demo accounts for evaluation.

### 3.2 Out of scope (MVP)

- Payroll, salary, overtime pay, and leave-balance accrual.
- Biometric devices, RFID, face recognition, and hardware integration.
- Native iOS/Android applications.
- GPS/geofencing and continuous location tracking. (Location tables were intentionally removed.)
- Email/SMS/push gateways. Mail is configured to the `log` driver.
- Multi-tenant SaaS, cross-company billing, and tenant isolation.
- Shift swapping, rotating shifts, and holiday calendars.
- Offline attendance capture.
- Request cancellation and withdrawal (see §8, BR-14; proposed post-MVP).
- Full Khmer localization of the UI (English UI in MVP).

## 4. Stakeholders and roles

| Role | System level | Primary responsibilities | Organizational scope |
| --- | --- | --- | --- |
| Super Admin | `admin` | System configuration, all organization data, roles, IP rules, audit review | Entire organization |
| Department Head / Manager | `department` | Offices, office users, staff, roles, approvals, reports | One department |
| Office Head / Officer | `office` | Staff, attendance oversight, approvals, field work, reports | One office |
| Staff | `staff` | Check in/out, permission requests, confirm field work, own history | Own records |

Additional actors:

- **HR / Operations** consumes reports and audits (may hold an admin or department account).
- **System** performs validation, IP matching, late calculation, notifications, and audit logging.

### 4.1 Permission model

Effective permissions are the **union** of:

1. The fixed user `level` defaults.
2. Permissions from assigned roles (`user_roles` → `role_permissions`).
3. Direct user grants/denials (`user_permissions.granted`).

`admin` bypasses permission checks and receives every permission slug. Frontend route guards are a usability layer only; the backend middleware and policies are authoritative.

### 4.2 Default permission matrix

| Group | Permission | Super Admin | Department Head | Office Head/Officer | Staff |
| --- | --- | :---: | :---: | :---: | :---: |
| Dashboard | `view_dashboard` | ✅ | ✅ | ✅ | ✅ |
| Organization | `manage_departments` | ✅ | — | — | — |
| Organization | `manage_department_users` | ✅ | — | — | — |
| Organization | `manage_offices` | ✅ | ✅ | — | — |
| Organization | `manage_office_users` | ✅ | ✅ | — | — |
| Organization | `manage_staff` | ✅ | ✅ | ✅ | — |
| Attendance | `view_attendance` | ✅ | ✅ | ✅ | ✅ |
| Attendance | `manage_attendance` | ✅ | ✅ | ✅ | — |
| Permission requests | `view_permission_requests` | ✅ | ✅ | ✅ | ✅ |
| Permission requests | `approve_permission_requests` | ✅ | ✅ | ✅ | — |
| Permission requests | `submit_permission_requests` | ✅ | ✅ | ✅ | ✅ |
| Field work | `view_field_work` | ✅ | ✅ | ✅ | ✅ |
| Field work | `approve_field_work` | ✅ | ✅ | ✅ | — |
| Field work | `submit_field_work` | ✅ | ✅ | ✅ | — |
| Reports | `view_reports` | ✅ | ✅ | ✅ | — |
| Reports | `export_reports` | ✅ | ✅ | ✅ | — |
| Administration | `manage_roles` | ✅ | ✅ | — | — |
| Administration | `manage_company_ips` | ✅ | — | — | — |
| Administration | `view_activity_logs` | ✅ | — | — | — |

> `manage_attendance` is defined and seeded to manager roles as a reserved permission for future attendance management; no route currently requires it, and no attendance edit or delete endpoint is exposed in the MVP. Corrections require a documented administrative procedure.

> Attendance capture is additionally restricted by business rule BR-07: only `staff` and `office` accounts assigned to an active office may check in/out. Department and admin accounts are administrative and cannot capture attendance.

## 5. Functional requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-01 | Users sign in with email or username and password; the API returns a Sanctum bearer token and the effective permission set. Inactive accounts are rejected. | Must |
| FR-02 | Every protected API request validates the token, active account, permission, and organizational scope. | Must |
| FR-03 | The dashboard shows role-scoped KPIs, attendance breakdowns, pending approvals, and charts. | Must |
| FR-04 | Super Admin can create, edit, deactivate, and delete departments; Department Head can create and manage offices within the department, including morning and afternoon schedules. | Must |
| FR-05 | Authorized managers can create, edit, reset passwords for, activate/deactivate, and delete users at their permitted levels (department users, office users, staff). | Must |
| FR-06 | Authorized managers can create roles and synchronize permissions; users may also receive direct permission grants. | Must |
| FR-07 | Super Admin can configure exact IPv4/IPv6 addresses or CIDR ranges, scoped globally, to a department, or to an office, with an active flag and notes. | Must |
| FR-08 | Staff and office accounts can check in and check out twice per day; the server records the real client IP, timestamps, session number, late minutes, and worked minutes. | Must |
| FR-09 | Authorized users can view attendance today and history with filters; results are scoped by level and paginated. | Must |
| FR-10 | Users can submit permission requests with type, date, time range, reason, optional description, and up to three photos. Approvers can approve or reject with a comment. | Must |
| FR-11 | Managers can assign field work to active staff in scope with an assignment title, destination, date, time range, description, and up to three photos. Staff confirm; managers can approve/reject. | Must |
| FR-12 | Authorized users can view daily, monthly, yearly, and per-staff reports, filter by organization and status, and export PDF or Excel. | Must |
| FR-13 | The system sends in-app notifications for submissions, approvals, rejections, confirmations, and related events; users can mark notifications read. | Must |
| FR-14 | The system records authentication, attendance, IP rejections, CRUD changes, approvals, exports, and other key events in an activity log viewable by Super Admin. | Must |
| FR-15 | Users can update their profile, change their password, and upload/remove an avatar. Avatars are served only to authorized viewers. | Must |
| FR-16 | Department Head can maintain staff positions and field-work assignment titles for their department; other authenticated users can list active reference titles in their scope. | Should |
| FR-17 | The system exposes a health endpoint for container and uptime checks. | Should |
| FR-18 | The system seeds demo departments, offices, users, IP rules, attendance, and requests for evaluation when the database is empty. | Should |

## 6. Non-functional requirements

| ID | Category | Requirement |
| --- | --- | --- |
| NFR-01 | Security | Passwords are hashed; API authentication uses Sanctum bearer tokens; login is rate-limited to 10 requests/minute with burst 5. |
| NFR-02 | Security | The edge Nginx overwrites `X-Forwarded-For` and `X-Real-IP` with the real socket address. The backend never trusts client-supplied forwarding headers. |
| NFR-03 | Security | PHP-FPM and MySQL are not publicly exposed; only the edge proxy (`:8080`) and phpMyAdmin (`:8081`) are published. |
| NFR-04 | Security | Evidence photos and avatars are stored on the private `local` disk and streamed through authorized API routes, never through a public URL. |
| NFR-05 | Authorization | Every list query is scope-filtered and every record action is policy-checked; self-approval is prohibited. |
| NFR-06 | Performance | List endpoints paginate (default 20, maximum 100); key foreign keys and date columns are indexed; typical API responses should complete within 2 seconds. |
| NFR-07 | Reliability | MySQL has a health check; containers restart unless stopped; migrations run automatically on backend start; demo seeding runs only when the users table is empty. |
| NFR-08 | Usability | The UI is responsive for desktop and mobile, uses the primary `#0c8442` and secondary `#01a4df` palette, and provides loading, empty, and error states. |
| NFR-09 | Compatibility | Modern evergreen browsers; PHP 8.3; MySQL 8.4; Node 22 build image; Framework7 React. |
| NFR-10 | Maintainability | Laravel 12 conventions, REST JSON envelope `{success,message,data,meta,errors}`, versioned migrations, seeders, and Docker Compose. |
| NFR-11 | Auditability | Activity logs are append-only through the API and include actor, action, subject, IP address, user agent, and properties. |
| NFR-12 | Privacy | Access to personal data and evidence is limited to the owner and authorized managers in scope; retention and backup procedures are documented. |
| NFR-13 | Time handling | Application timezone `Asia/Manila`; database timezone `+08:00`; attendance dates and times are evaluated server-side. |
| NFR-14 | Scalability | The API is stateless apart from bearer tokens; MySQL and shared storage are the stateful components; horizontal API scaling is possible with shared volumes. |
| NFR-15 | Observability | Container logs are available through `docker compose logs`; backend logs use stderr; health endpoint reports API status and timezone. |

## 7. Business rules

| ID | Rule |
| --- | --- |
| BR-01 | A user's organizational scope is determined by `level` plus `department_id`/`office_id`: admin = all, department = department, office = office, staff = self. |
| BR-02 | Effective permissions are the union of level defaults, role permissions, and direct grants; admin bypasses checks. |
| BR-03 | A user cannot approve or reject their own permission request or field work. |
| BR-04 | Attendance IP rules match exact IPv4/IPv6 addresses or CIDR ranges. Only active rules apply. |
| BR-05 | Applicable IP rules are global, office-specific, and department-wide; office-specific rules are evaluated before department/global rules. |
| BR-06 | An approved field-work assignment created by a department-level manager in the staff member's department grants an IP exemption for attendance on the work date. |
| BR-07 | Check-in and check-out are available only to `staff` and `office` accounts assigned to an active office. |
| BR-08 | A user must have an active office assignment before checking in; otherwise the API returns 422. |
| BR-09 | Two sessions are allowed per day: session 1 (morning) and session 2 (afternoon). Session 2 check-in requires session 1 check-out. |
| BR-10 | Lateness is calculated against the session start plus `ATTENDANCE_GRACE_MINUTES` (default 10). Session 1 uses morning start; session 2 uses afternoon start. |
| BR-11 | If either session is late, the attendance status becomes `late`; late minutes from both sessions are accumulated. |
| BR-12 | Check-out computes worked minutes for the segment; the second check-out adds both segments into `worked_minutes`. |
| BR-13 | Permission requests use types `personal`, `sick`, `emergency`, `vacation`, or `other`; dates cannot be in the past; end time must be after start time; photos are optional (max 3, 5 MB each, JPG/JPEG/PNG/WEBP). |
| BR-14 | Permission requests and field work move `pending` → `approved` or `rejected`; both terminal states are final. Cancellation/withdrawal is not exposed in the MVP. |
| BR-15 | Field work can only be assigned to active staff accounts; department managers are limited to their department, office managers to their office. Staff cannot create field work. |
| BR-16 | A field-work assignment title must be active and belong to the assignee's department. |
| BR-17 | Only the assigned staff member can confirm an assigned pending field work; confirmation sets it to approved. Managers may approve or reject pending field work in scope. |
| BR-18 | Reports count approved permission requests and approved field work as accounted days; absence is derived from expected working days minus present/approved-away days. Weekends are excluded from working days. |
| BR-19 | Notifications are in-app only in the MVP; no email or SMS is sent. |
| BR-20 | Office schedules require morning start < morning end ≤ afternoon start < afternoon end. Legacy `work_start_time` mirrors morning start and `work_end_time` mirrors afternoon end. |
| BR-21 | An attendance record is unique per user per date. Duplicate check-in and out-of-sequence check-out requests return 409. |
| BR-22 | Soft deletes are used for departments, offices, requests, company IPs, and users; attendance records are retained. |
| BR-23 | All attendance date/time decisions use the application timezone (`Asia/Manila`) and server time, not browser time. |
| BR-24 | IP-rejected check-in/out attempts are logged with the client IP and do not create or modify attendance. |

## 8. Acceptance criteria

| ID | Given / When / Then |
| --- | --- |
| AC-01 | Given valid active credentials, when the user signs in, then a bearer token and effective permissions are returned. Given invalid or inactive credentials, then login is rejected. |
| AC-02 | Given a staff account, when attendance history is requested, then only the staff member's records are returned. Office and department accounts see only their scope; admin sees all. |
| AC-03 | Given a client IP outside all applicable rules and no approved field work, when the user checks in, then the API returns 403, no attendance is created, and an `attendance.ip_rejected` activity is logged. |
| AC-04 | Given an applicable active IP rule, when the user checks in from that IP, then attendance is recorded with the real client IP. |
| AC-05 | Given an approved field-work assignment created by the staff member's department-level manager for today and an unauthorized IP, when the staff member checks in, then attendance is allowed and the field-work exemption is recorded. |
| AC-06 | Given a first check-in after morning start + grace, when the record is saved, then status is `late` and late minutes are correct. A second check-in after afternoon start + grace adds to late minutes. |
| AC-07 | Given session 1 is still open, when the user attempts session 2 check-in, then the API returns 409. Given no check-in, when the user checks out, then the API returns 422. |
| AC-08 | Given both sessions are complete, when the user checks in or out again, then the API returns 409. |
| AC-09 | Given a valid permission request, when submitted, then it is `pending`, approvers in scope are notified, and the requester sees it. When approved/rejected, the status is terminal and the requester is notified. |
| AC-10 | Given an approver who is the requester, when approval is attempted, then it is rejected. Given a non-pending request, when approval is attempted, then it returns 409. |
| AC-11 | Given a manager assigning field work, when the assignee is not active staff or is outside scope, then the API returns 422/403. When valid, the staff member is notified and can confirm. |
| AC-12 | Given a staff member who is not the assignee, when confirmation is attempted, then the API returns 403. Given the assignee and a pending assignment, confirmation sets status to approved. |
| AC-13 | Given report filters, when a report is requested, then totals reconcile with attendance, approved leave, and approved field work, and PDF/Excel exports download successfully. |
| AC-14 | Given a role permission change, when the affected user next loads `/api/me`, then the effective permission set reflects the union of roles and direct grants. |
| AC-15 | Given an avatar upload of a valid image, when saved, then authorized viewers can load it through the API and unauthorized viewers receive 403/404. Removal restores the initials fallback. |
| AC-16 | Given key actions (login, check-in, approval, export, CRUD), when performed, then corresponding activity-log entries are visible to Super Admin. |
| AC-17 | Given an office with morning/afternoon times, when saved with invalid ordering, then validation returns 422; valid schedules drive attendance lateness. |
| AC-18 | Given the Docker stack is started on a clean host, when MySQL becomes healthy, then migrations run, demo data seeds once, and the health endpoint returns success. |

## 9. MVP release criteria

- All **Must** functional requirements are implemented and demonstrable.
- All acceptance criteria above pass in a clean Docker environment.
- Default roles and permissions match §4.2; direct grants work.
- Attendance IP rules, AM/PM sessions, late calculation, and field-work exemption are verified.
- Approval scopes and self-approval prevention are verified.
- PDF and Excel exports open correctly.
- Private evidence and avatar access is verified with authorized and unauthorized accounts.
- Activity log captures the defined events.
- `README.md` and `API_DOCUMENTATION.md` are current.
- Backup and restore of MySQL and the private storage volume are tested.
- Known limitations are documented (no cancellation, no email/SMS, no location tracking, single-host deployment).

## 10. Assumptions, dependencies, and constraints

### Assumptions

- Each staff member belongs to one department and one office.
- Office networks have stable public IPs or CIDR ranges.
- Managers review requests during business hours; no automated escalation is required in MVP.
- The browser clock is not trusted; server time is authoritative.
- Demo data is acceptable for evaluation and is seeded only when the database is empty.

### Dependencies

- Docker Desktop / Docker Engine with Compose.
- MySQL 8.4, PHP 8.3, Node 22 build image, Nginx 1.27.
- Stable network access to the host on ports 8080/8081/3307 as configured.
- A generated `APP_KEY` in the root `.env`.

### Constraints

- Single-host Docker Compose deployment for MVP.
- No external mail/SMS provider; notifications are in-app.
- No native mobile app; mobile access is through the responsive web UI.
- No GPS/location tracking; attendance authorization is IP-based.
- The system does not calculate payroll or leave balances.

## 11. Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Office IP changes without updating rules | Staff cannot check in | Admin updates company IPs; IP rejections are logged; field-work exemption covers approved off-site work |
| Shared/public IP allows unauthorized users | Attendance integrity risk | Combine IP rules with authentication, office assignment, and audit review; consider device binding post-MVP |
| Approver unavailable | Requests remain pending | Add escalation/SLA reminders post-MVP; managers can approve within scope |
| Evidence files grow unbounded | Storage pressure | Enforce size/type limits; monitor volume; define retention and archival |
| Single-host failure | Downtime/data loss | Daily database and storage backups; documented restore procedure; off-host backup copy |
| Permission misconfiguration | Data exposure or blocked work | Default roles are seeded; permission changes are audited; admin bypass is limited to admin accounts |
| Manual attendance corrections | Audit gaps | No edit endpoint in MVP; corrections require a documented admin procedure and log entry |
| No cancellation flow | Stale pending requests | Approvers can reject; cancellation is a post-MVP enhancement |

## 12. Glossary

| Term | Meaning |
| --- | --- |
| Attendance session | One check-in/check-out pair; session 1 morning, session 2 afternoon |
| Grace period | Minutes after the scheduled start before lateness is counted (default 10) |
| Permission request | Leave/time-away request (personal, sick, emergency, vacation, other) |
| Field work | Off-site assignment created by a manager and confirmed by staff |
| IP rule | Exact address or CIDR range authorized for attendance |
| Scope | Organizational boundary (organization, department, office, self) |
| Effective permissions | Union of level defaults, role permissions, and direct grants |
| Evidence | Photos attached to permission requests or field work |
| DFD | Data Flow Diagram |
| ERD | Entity Relationship Diagram |

## 13. Approval

| Role | Name | Signature | Date |
| --- | --- | --- | --- |
| Business owner (HR/Operations) |  |  |  |
| Technical owner (IT) |  |  |  |
| Project sponsor |  |  |  |
