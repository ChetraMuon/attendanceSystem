# User Workflow — លំហូរការប្រើប្រាស់របស់អ្នកប្រើប្រាស់

| Item | Value |
| --- | --- |
| Product | AttendanceHub — Attendance Tracking & Approval System |
| Version | 1.0 |
| Date | 2026-12-18 |
| Roles covered | Staff, Office Head/Officer, Department Head, Super Admin |
| Frontend | Framework7 React SPA (`frontend/src`), hash routes `#/...` |
| Backend | Laravel 12 REST API (`backend/routes/api.php`), Sanctum bearer tokens |
| Verification basis | `frontend/src/utils/permissions.js`, `frontend/src/App.jsx`, `backend/routes/api.php`, controllers, policies, `RoleSeeder.php` |

## សេចក្តីសង្ខេបជាភាសាខ្មែរ

ឯកសារនេះបង្ហាញលំហូរការប្រើប្រាស់ (User Workflow) សម្រាប់អ្នកប្រើប្រាស់ទាំង ៤ កម្រិត៖ **Staff**, **Office Head/Officer**, **Department Head** និង **Super Admin**។ អ្នកប្រើប្រាស់ទាំងអស់ចូលតាមអ៊ីមែល ឬឈ្មោះអ្នកប្រើ និងពាក្យសម្ងាត់ បន្ទាប់មកប្រព័ន្ធបង្ហាញផ្ទាំងគ្រប់គ្រងតាមតួនាទី និងសិទ្ធិជាក់ស្តែង។ សិទ្ធិមានប្រភពពីការរួមបញ្ចូលគ្នានៃកម្រិតអ្នកប្រើ (level) តួនាទី (roles) និងការផ្តល់សិទ្ធិផ្ទាល់ (direct grants)។ សិទ្ធិនៅលើ Frontend គ្រាន់តែជាការណែនាំផ្លូវ រីឯ Backend គឺជាអ្នកសម្រេចចិត្តពិតប្រាកដ។ ឯកសារនេះក៏រួមបញ្ចូលតារាងផ្ទៀងផ្ទាត់សិទ្ធិ និងតារាងប្រៀបធៀបជាមួយ Figma (Figma មិនទាន់ត្រូវបានផ្តល់ជូនទេ ដូច្នេះជួរឈរ Figma ត្រូវបានទុកជាកន្លែងរង់ចាំ)។

---

## 1. Common entry flow (all roles)

```mermaid
flowchart TD
    A([Open AttendanceHub]) --> B["Sign in with email or username<br/>and password"]
    B --> C{"Active account and<br/>valid credentials?"}
    C -- "No" --> D["Error message<br/>stay on login"]
    D --> B
    C -- "Yes" --> E["Bearer token stored<br/>effective permissions loaded"]
    E --> F["Redirect to #/dashboard"]
    F --> G{"Route guard permission<br/>and backend scope"}
    G -- "Allowed" --> H["Load role-scoped workspace"]
    G -- "Denied" --> I["Access denied page<br/>403 on API"]
    H --> J["Sidebar shows only permitted sections"]
    J --> K["Open notifications, profile,<br/>avatar or sign out"]
```

| Step | Frontend | Backend | Result |
| --- | --- | --- | --- |
| 1 | `Login.jsx` submits `login` and `password` | `POST /api/login` with rate limiting `throttle:login` | Session validated |
| 2 | Stores bearer token | Returns token, user, level, role, effective permissions | Authenticated state |
| 3 | `App.jsx` renders `#/dashboard` | `GET /api/me` returns effective permissions | Guarded workspace |
| 4 | `permissions.js` hides/disables routes | `permission:*` middleware, policies, and level scopes | Defense in depth |
| 5 | `POST /api/logout` | Revokes current token | Signed out |

- Login accepts **email or username**.
- Every protected request requires `Authorization: Bearer <token>` and an active account (`active` middleware).
- The frontend `permissions.js` helpers (`hasPermission`, `canAccessRoute`) mirror server permission slugs for navigation only; the API enforces the authoritative check.
- Avatar and evidence images are loaded with the bearer token as authenticated blobs, not public URLs.

## 2. Role-to-screen access matrix

`Guard` = frontend hash-route guard (`ROUTE_ACCESS`); `API` = backend permission middleware and/or policy scope. Only screens exposed by the SPA are listed.

| Screen / route | Permission slug | Staff | Office Head/Officer | Department Head | Super Admin |
| --- | --- | :---: | :---: | :---: | :---: |
| `#/dashboard` | `view_dashboard` | ✅ | ✅ | ✅ | ✅ |
| `#/attendance` | `view_attendance` | ✅ own | ✅ office | ✅ department | ✅ all |
| `#/permission-requests` | `view_permission_requests` | ✅ own | ✅ office | ✅ department | ✅ all |
| `#/field-work` | `view_field_work` | ✅ own | ✅ office | ✅ department | ✅ all |
| `#/reports` | `view_reports` | — | ✅ office | ✅ department | ✅ all |
| `#/staff` and `#/staff/add` | `manage_staff` | — | ✅ office | ✅ department | ✅ all |
| `#/offices` | `manage_offices` | — | — | ✅ department | ✅ all |
| `#/departments` | `manage_departments` | — | — | — | ✅ |
| `#/department-users` | `manage_department_users` | — | — | — | ✅ |
| `#/office-users` | `manage_office_users` | — | — | ✅ department | ✅ all |
| `#/roles` | `manage_roles` | — | — | ✅ department | ✅ all |
| `#/company-ips` | `manage_company_ips` | — | — | — | ✅ |
| `#/activity-logs` | `view_activity_logs` | — | — | — | ✅ |
| `#/profile` | Any authenticated user | ✅ | ✅ | ✅ | ✅ |
| `#/notifications` | Any authenticated user | ✅ | ✅ | ✅ | ✅ |

Notes:

- The matrix reflects the seeded default roles (`RoleSeeder.php`). Custom roles and direct grants may extend any account's effective permissions; the backend checks the effective permission dynamically.
- `Super Admin` bypasses permission checks by level (`level=admin`) and receives every permission slug.
- Staff do not have `view_reports`; reports are manager/admin screens.
- Department and Admin accounts have attendance viewing/oversight but **cannot check in/out** (only `staff` and `office` accounts with an active office can capture attendance).
- `#/staff/add` is reachable only with `manage_staff`; `#/profile` and `#/notifications` require no specific permission beyond a valid active session.

## 3. Staff user workflow

Scope: self only. Own attendance, own permission requests, own assigned field work, own notifications and profile.

```mermaid
flowchart TD
    A([Sign in as Staff]) --> D["Staff dashboard<br/>personal KPIs and today's status"]

    D --> E["Attendance #/attendance"]
    E --> F{"Authorized company IP<br/>or approved field work today?"}
    F -- "No" --> G["Unauthorized network modal<br/>check-in blocked and logged"]
    F -- "Yes" --> H{"Session state"}
    H -- "No check-in" --> I["Check in session 1<br/>morning start + grace"]
    H -- "Session 1 open" --> J["Check out session 1<br/>worked minutes"]
    H -- "Session 1 done" --> K["Check in session 2<br/>afternoon start + grace"]
    H -- "Session 2 open" --> L["Check out session 2<br/>total worked minutes"]
    I --> M["Today summary"]
    J --> M
    K --> M
    L --> M
    M --> N["Own attendance history<br/>filter date and status"]

    D --> O["Permission requests"]
    O --> P["Submit request<br/>type, date, time range,<br/>reason, description, up to 3 photos"]
    P --> Q["Pending approval"]
    Q --> R["Receive in-app notification<br/>approved or rejected with comment"]

    D --> S["Field work"]
    S --> T["View assignments to me"]
    T --> U{"Pending and assigned by manager?"}
    U -- "Yes" --> V["Confirm assignment"]
    U -- "No" --> W["View status and review comment"]
    V --> X["Approved<br/>IP exemption only if assigned<br/>by department-level manager"]

    D --> Y["Notifications<br/>mark read"]
    D --> Z["Profile<br/>update details, change password,<br/>upload or remove avatar"]
    D --> AA["Sign out"]
```

| Step | Action | Screen | API | Guarded by |
| --- | --- | --- | --- | --- |
| 1 | Sign in | `Login` | `POST /api/login` | Rate limit, active flag |
| 2 | View dashboard | `Dashboard` | `GET /api/dashboard` | `view_dashboard`, self scope |
| 3 | Check IP and session status | `Attendance` | `GET /api/attendance/status` | Staff level, active office |
| 4 | Check in / check out | `Attendance` | `POST /api/attendance/check-in`, `/check-out` | IP rule or field-work exemption |
| 5 | View history | `Attendance` | `GET /api/attendance/history` | `view_attendance`, self scope |
| 6 | Submit permission request | `PermissionRequests` | `POST /api/permission-requests` | `submit_permission_requests`, validation |
| 7 | Track request status | `PermissionRequests` | `GET /api/permission-requests` | `view_permission_requests`, self scope |
| 8 | Confirm assigned field work | `FieldWork` | `PUT /api/field-work/{id}/confirm` | Assignee only, pending + assigned_by |
| 9 | Review notifications | `Notifications` | `GET /api/notifications` | Self only |
| 10 | Update profile / avatar | `Profile` | `PUT /api/profile`, `/api/profile/avatar` | Self only |

Staff edge cases:

| Situation | System behaviour |
| --- | --- |
| Check-in from an unauthorized network without approved field work | `403`, modal shown, `attendance.ip_rejected` logged, no record created |
| No active office assignment | `422`, contact administrator message |
| Session 2 check-in before session 1 check-out | `409` |
| Check-out before check-in | `422` |
| Check-in or check-out after both sessions complete | `409` |
| Attempt to approve/reject a permission request | No such control; API returns `403` without permission |
| Attempt to create/assign field work | No control; API returns `403` for staff level |
| Confirm someone else's field work | API returns `403` |

Field-work IP exemption: only an approved assignment whose `assigned_by` is a department-level manager in the staff member's department grants an attendance exemption on `work_date`. Assignments created by office-level managers or Super Admin still require an authorized company IP unless the staff member also has an approved department-manager assignment for that date.

## 4. Office Head / Officer workflow

Scope: one office (`office_id`). Manages office staff, reviews office attendance, approves office permission requests and field work, reads office reports, and can capture own attendance.

```mermaid
flowchart TD
    A([Sign in as Office Head/Officer]) --> D["Office officer dashboard<br/>office KPIs and pending approvals"]

    D --> E["Staff management #/staff"]
    E --> E1["Create staff in office<br/>position, assignment details"]
    E --> E2["Edit staff details"]
    E --> E3["Reset password"]
    E --> E4["Activate or deactivate account"]

    D --> F["Attendance oversight #/attendance"]
    F --> F1["Today's office attendance"]
    F --> F2["Filter history by date,<br/>staff and status"]
    F --> F3["Review present, late,<br/>absent and field-work exemption"]

    D --> G["Permission requests"]
    G --> G1["Open office request<br/>review reason and photos"]
    G1 --> G2{"Not requester and pending?"}
    G2 -- "No" --> G3["403 or 409"]
    G2 -- "Yes" --> G4{"Decision"}
    G4 -- "Approve" --> G5["Approved<br/>requester notified"]
    G4 -- "Reject" --> G6["Rejected with comment<br/>requester notified"]

    D --> H["Field work"]
    H --> H1["Assign to office staff<br/>department assignment title,<br/>destination, date, time, photos"]
    H1 --> H2["Staff notified to confirm"]
    H2 --> H3{"Staff confirms?"}
    H3 -- "Yes" --> H4["Approved"]
    H3 -- "Not yet" --> H5["Officer approves or rejects"]
    H5 -- "Approve" --> H4
    H5 -- "Reject" --> H6["Rejected with comment"]

    D --> I["Reports #/reports"]
    I --> I1["Daily, monthly, yearly<br/>and staff reports"]
    I1 --> I2["Export PDF or Excel"]

    D --> J["My attendance<br/>check in/out with IP rules"]
    D --> K["Notifications"]
    D --> L["Profile and avatar"]
    D --> M["Submit own permission request"]
    D --> N["Sign out"]
```

| Journey | Screens | Key API checks |
| --- | --- | --- |
| Manage office staff | `#/staff`, `#/staff/add` | `manage_staff`; controller limits queries/mutations to `office_id` |
| Oversee attendance | `#/attendance` | `view_attendance`; office scope; read-only except notification/status |
| Approve/reject permission request | `#/permission-requests` | `approve_permission_requests`; policy requires same office, not requester, pending |
| Assign field work | `#/field-work` | `submit_field_work`; assignee must be active staff in the office; assignment title from assignee's department |
| Approve/reject field work | `#/field-work` | `approve_field_work`; office scope, not requester, pending |
| Reports and exports | `#/reports` | `view_reports`, `export_reports`; office scope |
| Own attendance | `#/attendance` | Office level + active office + IP rule/field-work exemption |
| Own permission request | `#/permission-requests` | `submit_permission_requests`; cannot self-approve |

Office edge cases:

| Situation | System behaviour |
| --- | --- |
| Approves own permission request | `403` |
| Reviews request from another office | `403` |
| Assigns field work to staff in another office | `403` |
| Rejects already reviewed request | `409` |
| Uses inactive or out-of-department assignment title | `422` |
| Staff member has not confirmed yet | Officer may approve or reject directly |
| Tries to manage offices, departments, roles or company IPs | Not in default role; frontend hides route, backend returns `403` unless direct/custom grant |

## 5. Department Head workflow

Scope: one department (`department_id`). Manages offices, office-level accounts, staff in the department, department-scoped roles, approvals, and reports.

```mermaid
flowchart TD
    A([Sign in as Department Head]) --> D["Department dashboard<br/>department KPIs and pending approvals"]

    D --> E["Office management #/offices"]
    E --> E1["Create office in department<br/>morning and afternoon schedules"]
    E --> E2["Edit office details and schedule"]
    E --> E3["Activate, deactivate or delete office"]

    D --> F["Office user management #/office-users"]
    F --> F1["Create office-level account"]
    F --> F2["Edit, reset password,<br/>toggle active"]

    D --> G["Staff management #/staff"]
    G --> G1["Add staff with position<br/>and office in department"]
    G --> G2["Edit, reset password,<br/>toggle active"]

    D --> H["Roles and permissions #/roles"]
    H --> H1["Create department-scoped role"]
    H --> H2["Sync role permissions"]
    H --> H3["Direct permission grants where allowed"]

    D --> I["Attendance oversight #/attendance"]
    I --> I1["Department-wide today and history"]
    I1 --> I2["Filter by office, staff, date, status"]
    I1 --> I3["Reports and exports #/reports"]

    D --> J["Permission requests"]
    J --> J1["Review department request and evidence"]
    J1 --> J2{"Not requester and pending?"}
    J2 -- "Yes" --> J3{"Decision"}
    J3 -- "Approve" --> J4["Approved + requester notified"]
    J3 -- "Reject" --> J5["Rejected with comment + notified"]

    D --> K["Field work"]
    K --> K1["Assign to department staff<br/>using department assignment title"]
    K --> K2["Approve or reject pending assignments"]

    D --> L["Notifications"]
    D --> M["Profile and avatar"]
    D --> N["Submit own permission request"]
    D --> O["Sign out"]
```

Department Head notes:

- Department accounts **cannot check in or check out**; `POST /api/attendance/check-in` returns `403`. Their `#/attendance` is oversight only.
- `#/offices` is available only to Super Admin and Department Head by default.
- `#/department-users` and `#/departments` are Super Admin-only by default; `manage_roles` is available to both Department Head (department-scoped roles) and Super Admin.
- Department Head cannot approve their own permission request or field work (`PermissionRequestPolicy`, `FieldWorkRequestPolicy`).
- Department Head can create staff positions (`POST /api/staff-positions`) and assignment titles (`POST/DELETE /api/assignment-titles`) for their own department; these reference lists feed the staff and field-work forms. Assignment titles are required for field-work assignment.
- Field work must be assigned to active staff in the same department and use an active assignment title belonging to that staff member's department.
- Department Head does not have `manage_company_ips` or `view_activity_logs` by default.

## 6. Super Admin workflow

Scope: entire organization. Full configuration, oversight, approvals, exports, audit review, and self-service.

```mermaid
flowchart TD
    A([Sign in as Super Admin]) --> D["Super Admin dashboard<br/>organization-wide KPIs and charts"]

    D --> E["Organization"]
    E --> E1["Departments #/departments<br/>create, edit, deactivate, delete"]
    E --> E2["Offices #/offices<br/>create, edit, schedules, delete"]
    E --> E3["Department users #/department-users"]
    E --> E4["Office users #/office-users"]
    E --> E5["Staff #/staff and #/staff/add"]
    E --> E6["Staff accounts and<br/>department positions/titles<br/>reference list"]

    D --> F["Access control"]
    F --> F1["Roles and permissions #/roles<br/>create role, sync permissions"]
    F --> F2["Direct user grants"]
    F --> F3["Company IPs #/company-ips<br/>exact IPv4/IPv6 or CIDR<br/>global, department or office"]

    D --> G["Attendance and requests"]
    G --> G1["Attendance #/attendance<br/>whole organization"]
    G --> G2["Permission requests<br/>review and decide"]
    G --> G3["Field work<br/>assign, approve or reject"]

    D --> H["Reports #/reports"]
    H --> H1["Daily, monthly, yearly,<br/>per-staff reports"]
    H --> H2["Export PDF or Excel"]

    D --> I["Audit"]
    I --> I1["Activity logs #/activity-logs<br/>filter action, user, date"]

    D --> J["Self-service"]
    J --> J1["Notifications"]
    J --> J2["Profile and avatar"]
    J --> J3["Change password"]
    J --> J4["Submit own permission request"]
    D --> K["Sign out"]
```

Super Admin notes:

- `level=admin` bypasses permission checks and receives all permission slugs. Policies still prevent self-approval of own permission requests and field work.
- Admin accounts **cannot check in/out**; attendance capture is limited to staff and office levels.
- Staff positions (`POST /api/staff-positions`) and field-work assignment titles (`POST/DELETE /api/assignment-titles`) are created and removed by **Department Head** accounts for their own department; Super Admin can list them but receives `403` on create/delete. Reference data is exposed to forms through `GET /api/reference-data` and `GET /api/assignment-titles`.
- Company IP management is exposed only to accounts with `manage_company_ips` (Super Admin by default). Supported rules: exact IPv4/IPv6 or CIDR range, scoped globally (no office/department), to a department, or to an office; only active rules apply.
- Role changes and direct grants take effect on the affected user's next `/api/me` request; the backend checks effective permissions dynamically on every request.
- Activity logs are append-only from the API and viewable with `view_activity_logs` (Super Admin by default).

## 7. Permission verification (frontend guard ↔ backend enforcement)

| Capability | Frontend route guard | Backend middleware / policy | Verified result |
| --- | --- | --- | --- |
| Dashboard | `view_dashboard` | `permission:view_dashboard` | All four default roles allowed; non-granted custom roles denied |
| Attendance history | `view_attendance` | `permission:view_attendance` + self/office/department/all query scope | Staff self; office office; department department; admin all |
| Check-in / check-out | No route guard beyond login; controls shown on Attendance page | Level check (`staff`/`office`), active office, IP/field-work authorization | Department/admin `403`; unauthorized IP `403` with log |
| Permission request list | `view_permission_requests` | `permission:view_permission_requests` + controller scope | Self / office / department / all |
| Submit permission request | Button hidden without `submit_permission_requests` | `permission:submit_permission_requests` | All four default roles can submit; validation and photos enforced |
| Approve/reject permission request | Controls hidden without `approve_permission_requests` | `permission:approve_permission_requests` + `PermissionRequestPolicy` | Same scope, pending, not requester |
| Field work list | `view_field_work` | `permission:view_field_work` + controller scope | Staff self; office office; department department; admin all |
| Assign field work | Controls hidden without `submit_field_work` | `permission:submit_field_work` + `FieldWorkStoreRequest` + controller scope | Staff forbidden; assignee active staff in scope; active assignment title in assignee's department |
| Confirm field work | Control shown to assignee | Controller assignee check + pending + `assigned_by` not null | Only assignee can confirm |
| Approve/reject field work | Controls hidden without `approve_field_work` | `permission:approve_field_work` + `FieldWorkRequestPolicy` | Same scope, pending, not requester |
| Staff management | `manage_staff` | `permission:manage_staff` + controller scope | Office = office staff; department = department staff; admin = all |
| Offices | `manage_offices` | `permission:manage_offices` + `OfficePolicy`/scope | Department head department; admin all |
| Office users | `manage_office_users` | `permission:manage_office_users` + controller scope | Department head department; admin all |
| Departments | `manage_departments` | `permission:manage_departments` | Super Admin by default |
| Department users | `manage_department_users` | `permission:manage_department_users` | Super Admin by default |
| Roles | `manage_roles` | `permission:manage_roles` + role scope checks | Super Admin all; Department Head department-scoped roles |
| Company IPs | `manage_company_ips` | `permission:manage_company_ips` | Super Admin by default |
| Activity logs | `view_activity_logs` | `permission:view_activity_logs` | Super Admin by default |
| Reports | `view_reports` | `permission:view_reports` | Office, department, admin; staff denied |
| Exports | Buttons hidden without `export_reports` | `permission:export_reports` | Office, department, admin |
| Profile / avatar / notifications | No permission guard | `auth:sanctum` + `active` | Every active authenticated user; avatar served only to authorized viewers |

Authorization note: `canAccessRoute` and `hasPermission` in `frontend/src/utils/permissions.js` are advisory UX controls. Direct API calls are still checked by `permission:*` middleware, `authorize()` policies, `active` middleware, and explicit organizational scope filters. `manage_attendance` is granted to manager roles but no route currently requires it and no attendance edit/delete endpoint is exposed in the MVP.

## 8. Figma reconciliation

**Status: pending.** No Figma file, link, shared URL, or exported frame was supplied in the workspace or conversation. The implemented flows above were verified against the source code. To complete the visual comparison, provide the Figma URL and file access; then fill the "Figma frame" and "Reconciliation" columns.

| Flow | Implemented screen / route | Figma frame (to supply) | Figma URL | Reconciliation status | Notes / gaps to check against design |
| --- | --- | --- | --- | --- | --- |
| Login and demo accounts | `Login.jsx`, `#/login` |  |  | Pending Figma input | Confirm brand panel, field labels, demo-account accordion |
| Staff dashboard | `Dashboard` (`staff`), `#/dashboard` |  |  | Pending Figma input | Confirm KPIs and "today" card |
| Staff attendance | `#/attendance` |  |  | Pending Figma input | Confirm two-session layout, IP modal copy |
| Permission request form | `#/permission-requests` (modal) |  |  | Pending Figma input | Confirm fields, photo uploader, limits |
| Field work list and confirmation | `#/field-work` |  |  | Pending Figma input | Confirm confirm-button visibility for staff |
| Office staff management | `#/staff`, `#/staff/add` |  |  | Pending Figma input | Confirm staff form fields and position selector |
| Office attendance oversight | `#/attendance` |  |  | Pending Figma input | Confirm filters and summary cards |
| Office request review | `#/permission-requests` |  |  | Pending Figma input | Confirm evidence viewer and approve/reject modal |
| Office field-work assignment | `#/field-work` |  |  | Pending Figma input | Confirm assignment-title selector and date rules |
| Office reports and exports | `#/reports` |  |  | Pending Figma input | Confirm PDF/Excel buttons and chart layout |
| Department office form | `#/offices` |  |  | Pending Figma input | Confirm AM/PM schedule inputs and validation hints |
| Department office-user management | `#/office-users` |  |  | Pending Figma input | Confirm scope labels |
| Department roles | `#/roles` |  |  | Pending Figma input | Confirm permission grouping and department scope |
| Super Admin departments | `#/departments` |  |  | Pending Figma input | Confirm department form fields |
| Super Admin company IPs | `#/company-ips` |  |  | Pending Figma input | Confirm CIDR guidance and scope selector |
| Super Admin activity logs | `#/activity-logs` |  |  | Pending Figma input | Confirm filter bar and property viewer |
| Profile and avatar | `#/profile` |  |  | Pending Figma input | Confirm avatar remove/upload states |
| Notifications | `#/notifications` |  |  | Pending Figma input | Confirm unread indicator and mark-all-read |

Guidance for the Figma review:

1. Compare each frame's role, navigation items, and visible actions against §2 and §7.
2. Flag any Figma action that is missing a backend permission or scope; the code baseline is authoritative until a change request is approved.
3. Record design-only differences (spacing, labels, icons) separately from functional gaps.
4. Known functional gaps to note in reconciliation: no cancellation/withdrawal endpoints; no attendance edit endpoint (`manage_attendance` unused for writes); no location capture; admin/department accounts cannot capture attendance; no email/SMS notifications; English-only UI in MVP.

## 9. End-to-end verification checklist

- [x] Login with email or username works for all four demo levels; inactive accounts are rejected.
- [x] Frontend route guards match `ROLE_ACCESS`; unauthorized routes show `AccessDenied`.
- [x] Backend `permission:*` middleware and policies enforce the same permission slugs independently of the frontend.
- [x] Staff scope is self-only for attendance, requests, field work, notifications and profile.
- [x] Office and department scopes filter lists and reject out-of-scope record actions.
- [x] Self-approval is rejected for permission requests and field work.
- [x] Staff cannot create field work; assignee-only confirmation is enforced.
- [x] Attendance capture is limited to staff and office levels with an active office and IP/field-work authorization.
- [x] Office Head/Officer, Department Head and Super Admin flows align with seeded role permissions and dynamic effective permissions.
- [ ] Figma frames supplied and each row in §8 reconciled and signed off.
