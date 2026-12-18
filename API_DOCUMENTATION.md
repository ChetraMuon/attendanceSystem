# AttendanceHub — API Documentation

REST API for the AttendanceHub platform. All endpoints are served by the Laravel backend through the edge Nginx proxy.

- **Base URL (Docker):** `http://localhost:8080/api`
- **Content type:** `application/json` except photo uploads (`multipart/form-data`) and binary download endpoints
- **Auth scheme:** Laravel Sanctum bearer tokens
- **Timezone:** `Asia/Manila` by default (`ATTENDANCE_TIMEZONE`); timestamps are ISO 8601 with offset, dates are `YYYY-MM-DD`, times are `HH:MM` or `HH:MM:SS`

---

## Contents

- [Authentication](#authentication)
- [Response envelope](#response-envelope)
- [Pagination](#pagination)
- [Errors and status codes](#errors-and-status-codes)
- [Rate limiting](#rate-limiting)
- [Auth and session endpoints](#auth-and-session-endpoints)
- [Reference data and dashboard](#reference-data-and-dashboard)
- [Notifications](#notifications)
- [Departments](#departments)
- [Offices](#offices)
- [Staff accounts](#staff-accounts)
- [Department users](#department-users)
- [Office users](#office-users)
- [Roles and permissions](#roles-and-permissions)
- [Company IP addresses](#company-ip-addresses)
- [Attendance](#attendance)
- [Permission requests](#permission-requests)
- [Field work](#field-work)
- [Reports and exports](#reports-and-exports)
- [Activity logs](#activity-logs)
- [Scope enforcement](#scope-enforcement)
- [cURL quick start](#curl-quick-start)

---

## Authentication

1. Call `POST /login` with `login` (email **or** username), `password`, and optional `device_name`.
2. Store the returned `token`.
3. Send it on every protected request:

```http
Authorization: Bearer 1|xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
Accept: application/json
```

Tokens do not expire automatically. They are revoked on logout, on password change (other tokens), on admin password reset, and when an account is deactivated or deleted. A deactivated account receives `403` even with a valid token.

Public endpoints: `GET /health`, `POST /login`. Everything else requires a token.

---

## Response envelope

**Success**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {},
  "meta": null
}
```

**Error**

```json
{
  "success": false,
  "message": "You do not have permission to perform this action.",
  "errors": null,
  "data": null
}
```

`errors` is an object of validation messages when the failure is a `422`, and sometimes carries context for domain errors (for example `client_ip` and `ip_authorized` on a blocked check-in).

Binary endpoints (`/reports/export/*`, request photos, profile photos) do **not** use the envelope; they return the file stream or an error envelope.

---

## Pagination

Paginated endpoints accept:

| Parameter | Default | Range |
| --- | --- | --- |
| `page` | `1` | ≥ 1 |
| `per_page` | `20` (some endpoints `15`) | 1–100 |

The response places rows in `data` and page info in `meta`:

```json
{
  "success": true,
  "message": "Staff loaded.",
  "data": [
    { "id": 1, "name": "Maria Santos" }
  ],
  "meta": {
    "current_page": 1,
    "last_page": 3,
    "per_page": 15,
    "total": 42,
    "from": 1,
    "to": 15
  }
}
```

---

## Errors and status codes

| Status | Meaning | Typical cause |
| --- | --- | --- |
| `200` | OK | Successful read/update |
| `201` | Created | Resource created |
| `401` | Unauthenticated | Missing/invalid token |
| `403` | Forbidden | Missing permission, out-of-scope record, unauthorized IP, inactive account |
| `404` | Not found | Unknown ID or record outside your scope |
| `409` | Conflict | Duplicate check-in session / completed attendance |
| `422` | Validation or domain rule | Invalid fields, invalid date range, self-deactivation |
| `429` | Too many requests | Login or API throttle |
| `500` | Server error | Unexpected failure (message hidden unless `APP_DEBUG=true`) |

Validation example:

```json
{
  "success": false,
  "message": "The email has already been taken.",
  "errors": {
    "email": ["The email has already been taken."]
  },
  "data": null
}
```

Blocked check-in example (`403`):

```json
{
  "success": false,
  "message": "Check-in rejected: your connection is not from an authorized company network.",
  "errors": {
    "client_ip": "203.0.113.44",
    "ip_authorized": false
  },
  "data": {
    "client_ip": "203.0.113.44",
    "ip_authorized": false
  }
}
```

The SPA uses this response to open the network-blocked dialog with the detected IP.

---

## Rate limiting

| Scope | Limit |
| --- | --- |
| `POST /login` | 10 requests/min per `login + IP`, plus 25/min per IP |
| All other API routes | 120 requests/min per authenticated user or IP |

Exceeding a limit returns `429` with `"Too many attempts. Please wait and try again."` (Laravel throttle response wording may vary slightly by route).

---

## Auth and session endpoints

### `GET /health`

Public health check.

```json
{
  "success": true,
  "message": "Attendance API is running.",
  "data": {
    "app": "AttendanceHub",
    "time": "2026-12-15T09:12:44+08:00",
    "timezone": "Asia/Manila"
  }
}
```

### `POST /login`

| Field | Type | Rules |
| --- | --- | --- |
| `login` | string | required, max 255; email or username |
| `password` | string | required |
| `device_name` | string | optional, max 100; defaults to `attendance-web` |

```bash
curl -X POST http://localhost:8080/api/login \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"login":"staff@attendance.test","password":"Password@123","device_name":"web"}'
```

Response `data`:

```json
{
  "token": "3|...",
  "token_type": "Bearer",
  "user": {
    "id": 24,
    "name": "Maria Santos",
    "email": "staff@attendance.test",
    "level": "staff",
    "permissions": ["view_dashboard", "view_attendance", "..."],
    "roles": [{ "id": 4, "name": "Staff", "slug": "staff", "level": "staff" }]
  },
  "today_attendance": null,
  "home_route": "/dashboard"
}
```

### `GET /me`

Returns `{ user, today_attendance, home_route }` for the current token. Loads department, office, staff profile, roles, permissions, and today's attendance.

### `POST /logout`

Revokes the current access token. Returns `success: true` with no data.

### `POST /change-password`

| Field | Rules |
| --- | --- |
| `current_password` | required |
| `password` | required, confirmed, min 8 |

Revokes all **other** tokens. Returns `422` with `errors.current_password` if the current password is wrong.

### `PUT /profile`

| Field | Rules |
| --- | --- |
| `name` | sometimes required, max 120 |
| `email` | sometimes required, unique |
| `username` | optional, alpha-dash, unique |
| `phone` | optional, max 30 |
| `job_title` | optional, max 100 |

Returns the updated `UserResource`.

### `POST /profile/avatar`

Upload or replace the current user's profile photo. Send `multipart/form-data` with a single `avatar` file.

| Field | Rules |
| --- | --- |
| `avatar` | required image, `jpg/jpeg/png/webp`, max 2 MB |

```bash
curl -X POST http://localhost:8080/api/profile/avatar \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" \
  -F "avatar=@profile.png"
```

Returns the updated `UserResource`; `avatar_url` changes to a versioned `/api/users/{id}/avatar?v=...` URL. Replacing a photo deletes the previous file.

### `DELETE /profile/avatar`

Removes the current user's profile photo and returns the updated `UserResource` with `avatar_url: null`.

### `GET /users/{user}/avatar`

Streams a user's profile photo after authorization. A user can always view their own photo; other photos follow the same scope rules as `UserPolicy` (admins can view all, department users their department, office users their office). Responds with an image and `Cache-Control: private, max-age=300`. The SPA fetches it as a blob with the bearer token, so `<img>` tags never expose the token.

Profile photo bytes are stored on the private disk, not in the public web root. Files are not executable and are served with their detected image MIME type.

---

## Reference data and dashboard

### `GET /reference-data`

Returns the scoped option lists used to build forms and filters:

```json
{
  "departments": [{ "id": 1, "name": "Head Office", "code": "HQ" }],
  "offices": [{ "id": 1, "name": "HQ Main Office", "code": "HQ-MAIN", "department_id": 1 }],
  "staff": [{ "id": 24, "name": "Maria Santos", "employee_code": "STF-0001", "office_id": 1, "department_id": 1 }],
  "staff_positions": [{ "id": 3, "department_id": 1, "title": "Internship" }],
  "roles": [{ "id": 4, "name": "Staff", "slug": "staff", "level": "staff", "permissions": ["..."] }],
  "permissions": [{ "slug": "view_reports", "name": "View reports", "group": "Reports" }],
  "request_types": [{ "value": "personal", "label": "Personal" }],
  "statuses": [{ "value": "pending", "label": "Pending" }],
  "client_ip": "172.19.0.1",
  "ip_authorized": true,
  "ip_rule": "Docker bridge (demo)",
  "today": "2026-12-15",
  "timezone": "Asia/Manila"
}
```

Lists are automatically narrowed by level:

- Admin: everything
- Department: own department
- Office/staff: own office
- Staff: staff list contains only themselves

### `GET /dashboard`

Requires `view_dashboard`.

```json
{
  "role": "staff",
  "date": "2026-12-15",
  "stats": [
    { "key": "today", "label": "Today's Status", "value": "Present", "icon": "calendar", "tone": "green" }
  ],
  "attendance": {
    "total": 10,
    "present": 7,
    "late": 1,
    "absent": 2,
    "on_leave": 1,
    "field_work": 1,
    "checked_out": 4,
    "present_percent": 70,
    "late_percent": 14,
    "absent_percent": 20
  },
  "pending": {
    "permission_requests": 2,
    "field_work": 1
  },
  "charts": {
    "daily": [{ "label": "Dec 09", "present": 8, "late": 1, "absent": 1 }],
    "monthly": [],
    "status_distribution": [
      { "key": "present", "label": "Present", "value": 6, "color": "#0c8442" },
      { "key": "late", "label": "Late", "value": 1, "color": "#f59e0b" }
    ],
    "departments": [],
    "offices": []
  },
  "staff_today": [],
  "recent_attendance": [],
  "recent_requests": []
}
```

The exact keys vary by level (staff receives personal stats, admin receives organization KPIs).

---

## Notifications

### `GET /notifications`

| Query | Description |
| --- | --- |
| `unread_only` | `1`/`true` to return unread only |
| `per_page` | 1–100, default 20 |

Returns paginated notification objects:

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "type": "request_submitted",
  "title": "New permission request",
  "message": "Juan dela Cruz submitted a permission request for today.",
  "url": "/permission-requests",
  "read_at": null,
  "is_read": false,
  "created_at": "2026-12-15T06:12:00.000000Z"
}
```

### `GET /notifications/unread-count`

```json
{ "success": true, "message": "Success", "data": { "count": 3 } }
```

### `POST /notifications/read-all`

Marks all current-user notifications as read.

### `POST /notifications/{notification}/read`

Marks one notification as read. Returns the updated notification.

---

## Departments

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/departments` | Authenticated (scoped) |
| `GET` | `/departments/{department}` | Authenticated (scoped) |
| `POST` | `/departments` | `manage_departments` |
| `PUT` | `/departments/{department}` | `manage_departments` |
| `DELETE` | `/departments/{department}` | `manage_departments` |

**List query:** `search`, `is_active`, `per_page`, `page`.

**Create/update body:**

```json
{
  "name": "Head Office",
  "code": "HQ",
  "description": "Executive and administration teams.",
  "email": "headoffice@attendance.test",
  "phone": "+63 2 8555 0100",
  "address": "100 Ayala Avenue, Makati City",
  "is_active": true
}
```

`code` must be unique and alpha-dash. Delete is a soft delete and is rejected while dependent records still reference the department.

**Department object:**

```json
{
  "id": 1,
  "name": "Head Office",
  "code": "HQ",
  "description": "...",
  "email": "headoffice@attendance.test",
  "phone": "+63 2 8555 0100",
  "address": "...",
  "is_active": true,
  "offices_count": 2,
  "staff_count": 5,
  "users_count": 3,
  "created_at": "...",
  "updated_at": "..."
}
```

---

## Offices

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/offices` | Authenticated (scoped) |
| `GET` | `/offices/{office}` | Authenticated (scoped) |
| `POST` | `/offices` | `manage_offices` |
| `PUT` | `/offices/{office}` | `manage_offices` |
| `DELETE` | `/offices/{office}` | `manage_offices` |

**List query:** `search`, `department_id`, `is_active`, `per_page`, `page`.

**Create/update body:**

```json
{
  "department_id": 1,
  "name": "HQ Main Office",
  "code": "HQ-MAIN",
  "address": "100 Ayala Avenue",
  "city": "Makati City",
  "phone": "+63 2 8555 0101",
  "email": "main@attendance.test",
  "morning_start_time": "08:00",
  "morning_end_time": "12:00",
  "afternoon_start_time": "13:00",
  "afternoon_end_time": "17:00",
  "is_active": true
}
```

`morning_start_time`, `morning_end_time`, `afternoon_start_time`, and `afternoon_end_time` use `HH:MM`. The morning end must be after the morning start; the afternoon start must be at or after the morning end; and the afternoon end must be after the afternoon start. The legacy `work_start_time` / `work_end_time` fields remain in responses and mirror the morning start and afternoon end. Department users can only manage offices inside their own department.

---

## Staff accounts

Requires `manage_staff`. Office managers see only their office; department managers only their department; admins see all.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/staff` | List staff |
| `POST` | `/staff` | Create staff |
| `GET` | `/staff/{user}` | Detail |
| `PUT` | `/staff/{user}` | Update |
| `DELETE` | `/staff/{user}` | Soft delete, revoke tokens |
| `POST` | `/staff/{user}/reset-password` | Generate a temporary password |
| `POST` | `/staff/{user}/toggle-active` | Activate/deactivate |

**List query:** `search` (name/email/employee code), `department_id`, `office_id`, `is_active`, `per_page`.

Department managers can create department-specific position choices:

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/staff-positions` | Create a position for the manager's department |

```json
{ "title": "Internship" }
```

The position appears in `/reference-data` as `staff_positions` and can be assigned to staff with the nullable `staff_position_id` field. A position must belong to the staff member's department.

Only department-level manager accounts can create staff positions or field-work assignment titles, and both are scoped to the manager's department:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/assignment-titles` | List active assignment titles in scope (all authenticated users; admin sees all) |
| `POST` | `/assignment-titles` | Create a department field-work assignment title: `{ "title": "Client visit" }` |
| `DELETE` | `/assignment-titles/{assignmentTitle}` | Remove an assignment title from the manager's department |

**Create body:**

```json
{
  "name": "Maria Santos",
  "email": "maria.santos@example.com",
  "username": "maria.santos",
  "password": "StrongPass@123",
  "phone": "+63 917 555 0100",
  "job_title": "Accounts Specialist",
  "employee_code": "STF-0101",
  "office_id": 1,
  "staff_position_id": 3,
  "role_ids": [4],
  "permissions": ["view_reports"],
  "is_active": true,
  "designation": "Senior Accounts Specialist",
  "date_of_birth": "1992-04-15",
  "gender": "female",
  "address": "Makati City",
  "city": "Makati City",
  "emergency_contact_name": "HR Helpdesk",
  "emergency_contact_phone": "+63 2 8555 0199",
  "join_date": "2019-04-15"
}
```

Notes:

- `office_id` is required in practice (staff must belong to an active office).
- `role_ids` is required and must contain at least one role assignable by the actor.
- `username` and `employee_code` are generated when omitted.
- Direct `permissions` are validated against the actor's own permissions for non-admins.
- `password` is required on create; optional on update.

**Temporary password response:**

```json
{
  "success": true,
  "message": "Password reset successfully. Share the temporary password securely.",
  "data": { "temporary_password": "aB3dE7hJ9kLm" }
}
```

---

## Department users

All routes require `manage_department_users` **and** admin level.

| Method | Path |
| --- | --- |
| `GET` | `/department-users` |
| `POST` | `/department-users` |
| `GET` | `/department-users/{user}` |
| `PUT` | `/department-users/{user}` |
| `DELETE` | `/department-users/{user}` |
| `POST` | `/department-users/{user}/reset-password` |
| `POST` | `/department-users/{user}/toggle-active` |

Create body: same as staff, but `department_id` is required and `office_id` is ignored (`null`). Roles must be level `department`.

---

## Office users

All routes require `manage_office_users`.

| Method | Path |
| --- | --- |
| `GET` | `/office-users` |
| `POST` | `/office-users` |
| `GET` | `/office-users/{user}` |
| `PUT` | `/office-users/{user}` |
| `DELETE` | `/office-users/{user}` |
| `POST` | `/office-users/{user}/reset-password` |
| `POST` | `/office-users/{user}/toggle-active` |

Create body: same as staff, but `office_id` is required. Department and office are derived from the selected office. Office-level actors are forced to their own office. Roles must be level `office`.

List filters: `search`, `department_id`, `office_id`, `is_active`, `per_page`.

---

## Roles and permissions

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/roles` | `manage_roles` |
| `POST` | `/roles` | `manage_roles` |
| `GET` | `/roles/{role}` | `manage_roles` |
| `PUT` | `/roles/{role}` | `manage_roles` |
| `DELETE` | `/roles/{role}` | `manage_roles` |
| `POST`/`PUT` | `/roles/{role}/permissions` | `manage_roles` |
| `GET` | `/permissions` | `manage_roles` |

**List query:** `search`, `level`, `per_page`.

**Create/update body:**

```json
{
  "name": "Regional Supervisor",
  "slug": "regional-supervisor",
  "level": "office",
  "department_id": 1,
  "description": "Supervises one office.",
  "permissions": ["view_dashboard", "view_attendance", "view_reports"]
}
```

Rules and safeguards:

- `level` is one of `admin`, `department`, `office`, `staff`.
- Non-admins cannot create roles at a higher level than themselves, grant permissions they do not hold, or modify global/system roles.
- System roles cannot be deleted; they also cannot be moved to another level/scope.
- A role assigned to users cannot be deleted until reassigned.
- `syncPermissions` body: `{ "permissions": ["view_dashboard", "..."] }`.

**Role object:**

```json
{
  "id": 4,
  "name": "Staff",
  "slug": "staff",
  "level": "staff",
  "department_id": null,
  "description": "Checks in and out, and submits requests.",
  "is_system": true,
  "permissions": [{ "id": 4, "name": "View attendance", "slug": "view_attendance", "group": "Attendance" }],
  "permission_slugs": ["view_attendance"],
  "users_count": 10,
  "created_at": "..."
}
```

**Permission object:** `{ id, name, slug, group, description }`.

---

## Company IP addresses

Requires `manage_company_ips` (admin in the seeded setup).

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/company-ips` | List rules |
| `POST` | `/company-ips` | Create rule |
| `GET` | `/company-ips/{companyIp}` | Detail |
| `PUT` | `/company-ips/{companyIp}` | Update |
| `DELETE` | `/company-ips/{companyIp}` | Delete |

**List query:** `search`, `office_id`, `is_active`, `per_page`.

**Create/update body:**

```json
{
  "label": "HQ public NAT",
  "ip_address": "203.0.113.0/24",
  "office_id": 1,
  "department_id": null,
  "is_active": true,
  "notes": "Primary office egress range."
}
```

- `ip_address` accepts exact IPv4/IPv6 or CIDR. Prefix bounds are validated (0–32 IPv4, 0–128 IPv6).
- `office_id` and `department_id` are optional scoping. Office-scoped rules apply only to users in that office; department-scoped rules only to that department; unscoped rules are global.
- More specific (office-scoped) rules are matched before global rules.
- Inactive rules are ignored.

---

## Attendance

### `GET /attendance/status`

Any authenticated user. Returns today's record plus network and session state.

```json
{
  "date": "2026-12-15",
  "server_time": "2026-12-15T09:12:44+08:00",
  "attendance": null,
  "client_ip": "172.19.0.1",
  "ip_authorized": true,
  "attendance_allowed": true,
  "field_work_ip_exemption": false,
  "field_work_assignment": null,
  "ip_rule": "Docker bridge (demo)",
  "can_check_in": true,
  "can_check_out": false,
  "work_start_time": "08:00:00",
  "work_end_time": "17:00:00",
  "morning_start_time": "08:00:00",
  "morning_end_time": "12:00:00",
  "afternoon_start_time": "13:00:00",
  "afternoon_end_time": "17:00:00",
  "grace_minutes": 10
}
```

`attendance` is an `AttendanceResource` or `null`.
`attendance_allowed` is true when the client IP is authorized or the staff member has an eligible, approved department field-work assignment for today. `field_work_ip_exemption` indicates that the assignment is allowing attendance while the IP itself is unauthorized; `field_work_assignment` contains that assignment's `id` and `title`, or `null`.

### `POST /attendance/check-in`

Staff and Office Head/Officer accounts. Requires an active office and either an authorized client IP or a same-day, approved department field-work assignment created by a department-level manager for the staff member's department. The field-work exception does not change or hide the recorded client IP.

| Field | Rules |
| --- | --- |
| `notes` | optional, max 500 |

First check-in creates today's attendance. After the first check-out, a second check-in is allowed. A third check-in returns `409` with the existing record. Lateness for the first session is measured against the office morning start; the second session is measured against the afternoon start. Both use `ATTENDANCE_GRACE_MINUTES`.

```bash
curl -X POST http://localhost:8080/api/attendance/check-in \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"notes":"Starting approved department field work"}'
```

Success `data` is the attendance record; `message` confirms the check-in.

Possible errors:

| Status | Message |
| --- | --- |
| `403` | Not a staff or office-level account / unauthorized network without an eligible field-work assignment |
| `409` | Both sessions already completed |
| `422` | Account is not assigned to an active office |

### `POST /attendance/check-out`

Same body and rules as check-in, including the eligible field-work exception. Allowed after a check-in, or after the second check-in. Returns the updated record with total worked hours.

### `GET /attendance/history`

Requires `view_attendance`. Scoped to the actor.

| Query | Description |
| --- | --- |
| `status` | `present`, `late`, etc. |
| `date_from`, `date_to` | Inclusive date range |
| `month` | `YYYY-MM` |
| `user_id` | Staff member |
| `office_id`, `department_id` | Scope filters |
| `per_page`, `page` | Pagination |

Returns paginated `AttendanceResource` rows.

### `GET /attendance/today`

Requires `view_attendance`.

| Query | Description |
| --- | --- |
| `date` | Defaults to today |
| `search` | Staff name or employee code (managers) |
| `office_id` | Filter |
| `per_page` | Pagination |

Both roles receive `{ date, records, summary }` in `data`. For staff, `records` contains only their own record. For managers, `records` is a roster of `user`, `attendance`, `status` (`present`/`late`/`absent`), and `date`, and `meta` carries the pagination info.

### Attendance object

```json
{
  "id": 501,
  "user_id": 24,
  "department_id": 1,
  "office_id": 1,
  "attendance_date": "2026-12-15",
  "check_in_at": "2026-12-15T08:02:11+08:00",
  "check_out_at": "2026-12-15T17:03:40+08:00",
  "check_in_ip": "172.19.0.1",
  "check_out_ip": "172.19.0.1",
  "check_in_at_2": null,
  "check_out_at_2": null,
  "check_in_ip_2": null,
  "check_out_ip_2": null,
  "status": "present",
  "late_minutes": 0,
  "worked_minutes": 541,
  "worked_hours": 9.02,
  "notes": null,
  "created_at": "..."
}
```

---

## Permission requests

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/permission-requests` | `view_permission_requests` |
| `POST` | `/permission-requests` | `submit_permission_requests` |
| `GET` | `/permission-requests/{id}` | `view_permission_requests` |
| `GET` | `/permission-requests/{id}/photos/{photo}` | `view_permission_requests` |
| `PUT` | `/permission-requests/{id}/approve` | `approve_permission_requests` |
| `PUT` | `/permission-requests/{id}/reject` | `approve_permission_requests` |

**List query:** `search`, `status`, `type`, `date_from`, `date_to`, `user_id`, `office_id`, `department_id`, `per_page`, `page`.

Staff automatically see only their own requests.

### Create (multipart)

| Field | Rules |
| --- | --- |
| `type` | required: `personal`, `sick`, `emergency`, `vacation`, `other` |
| `request_date` | required, today or later |
| `start_time` | required, `HH:MM` |
| `end_time` | required, after `start_time` |
| `reason` | required, max 255 |
| `description` | optional, max 2000 |
| `photos[]` | optional, up to 3 images: jpg/jpeg/png/webp, 5 MB each |

```bash
curl -X POST http://localhost:8080/api/permission-requests \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" \
  -F "type=personal" \
  -F "request_date=2026-12-16" \
  -F "start_time=13:00" \
  -F "end_time=15:30" \
  -F "reason=Bank appointment" \
  -F "description=Housing loan documents." \
  -F "photos[]=@evidence.jpg"
```

Returns `201` with the created request, its `photos` (metadata) and empty `approvals`.

### Approve / reject

```json
{ "comment": "Approved. Please submit supporting documents." }
```

`comment` is optional, max 1000. Only `pending` requests can be reviewed. Approval/rejection records an approval row, notifies the submitter, and writes an activity log. Out-of-scope reviewers receive `403`.

### Photo endpoint

`GET /permission-requests/{id}/photos/{photo}` streams the private image (with `Content-Type` and `Content-Disposition`) after verifying the request belongs to the caller's scope. SPA clients request it as a blob with the bearer token; direct unauthenticated access returns `401`.

### Request object

```json
{
  "id": 12,
  "user_id": 24,
  "department_id": 1,
  "office_id": 1,
  "type": "personal",
  "request_date": "2026-12-16",
  "start_time": "13:00:00",
  "end_time": "15:30:00",
  "reason": "Bank appointment",
  "description": "...",
  "status": "pending",
  "submitted_at": "...",
  "reviewed_at": null,
  "review_comment": null,
  "user": { "id": 24, "name": "Maria Santos", "level": "staff" },
  "reviewer": null,
  "photos": [{ "id": 3, "original_name": "evidence.jpg", "mime_type": "image/jpeg", "size": 123456 }],
  "approvals": [],
  "created_at": "..."
}
```

---

## Field work

| Method | Path | Permission |
| --- | --- | --- |
| `GET` | `/field-work` | `view_field_work` |
| `POST` | `/field-work` | `submit_field_work` |
| `GET` | `/field-work/{id}` | `view_field_work` |
| `GET` | `/field-work/{id}/photos/{photo}` | `view_field_work` |
| `PUT` | `/field-work/{id}/confirm` | Authenticated assignee only |
| `PUT` | `/field-work/{id}/approve` | `approve_field_work` |
| `PUT` | `/field-work/{id}/reject` | `approve_field_work` |

**List query:** same filter family as permission requests (`search`, `status`, `date_from`, `date_to`, `user_id`, `office_id`, `department_id`, `per_page`). Staff see only assignments to themselves; office users see their office; department users see their department; admins see all.

### Create / assign (multipart)

Managers with `submit_field_work` (seeded for Office Manager, Department Manager, and Super Admin) assign field work to active staff in their scope. Staff accounts cannot create field-work assignments.

| Field | Rules |
| --- | --- |
| `user_id` | required for non-staff; active staff account in the caller's scope |
| `assignment_title_id` | required; active assignment title belonging to the assignee's department |
| `title` | optional, max 150; the assignment title text is copied to the request |
| `destination` | required, max 255 |
| `work_date` | required, today or later |
| `start_time` | required, `HH:MM` |
| `expected_end_time` | required, after `start_time` |
| `description` | optional, max 2000 |
| `photos[]` | optional, up to 3 images: jpg/jpeg/png/webp, 5 MB each |

The assignment starts as `pending` with `assigned_by` set to the manager and `submitted_at` set; the assignee is notified to confirm. Only the assigned staff member can call `/confirm` while the assignment is `pending` and `assigned_by` is set. Confirmation sets `status=approved`, records the staff member as reviewer, inserts an approval row, notifies the manager, and writes an activity log. Managers with `approve_field_work` in the same scope can approve or reject pending assignments. Approve/reject use the same optional `comment` body as permission requests. An approved assignment created by a department-level manager in the staff member's department grants an attendance IP exemption on `work_date`.

**Field work object:**

```json
{
  "id": 8,
  "user_id": 24,
  "department_id": 1,
  "office_id": 1,
  "assignment_title_id": 2,
  "title": "Client onboarding visit",
  "destination": "BGC Corporate Center, Taguig",
  "work_date": "2026-12-15",
  "start_time": "09:00:00",
  "expected_end_time": "12:00:00",
  "description": "...",
  "status": "approved",
  "assigned_by": 3,
  "submitted_at": "...",
  "reviewed_at": "...",
  "review_comment": null,
  "user": {},
  "reviewer": {},
  "assigned_by_user": {},
  "department": {},
  "office": {},
  "photos": [],
  "approvals": []
}
```

---

## Reports and exports

All report endpoints require `view_reports`; exports require `export_reports`.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/reports/attendance` | Range report |
| `GET` | `/attendance/reports` | Alias of the above |
| `GET` | `/reports/daily` | Single-day report |
| `GET` | `/reports/monthly` | Calendar-month report |
| `GET` | `/reports/yearly` | Calendar-year report |
| `GET` | `/reports/staff/{user}` | Individual staff report |
| `GET` | `/reports/export/pdf` | PDF download |
| `GET` | `/reports/export/excel` | XLSX download |

### Query parameters

| Parameter | Applies to | Description |
| --- | --- | --- |
| `date_from`, `date_to` | attendance, staff, exports | Inclusive range; default month-to-date |
| `date` | daily | `YYYY-MM-DD`, default today |
| `month` | monthly | `YYYY-MM`, default current month |
| `year` | yearly | `2000–2100`, default current year |
| `department_id`, `office_id`, `user_id`, `staff_position_id`, `status` | all report types | Filters, automatically narrowed by scope |

Constraints: `date_from <= date_to`, maximum span **366 days**; violations return `422`.

### Report response shape

```json
{
  "meta": {
    "date_from": "2026-12-01",
    "date_to": "2026-12-15",
    "days": 15,
    "working_days": 11,
    "generated_at": "2026-12-15T09:30:00+08:00",
    "scope": "Head Office"
  },
  "summary": {
    "total_staff": 5,
    "present": 44,
    "late": 3,
    "absent": 6,
    "on_leave": 1,
    "field_work": 1,
    "checked_out": 40,
    "attendance_rate": 80.0,
    "late_rate": 6.8,
    "total_hours": 396.5,
    "average_hours": 9.01
  },
  "daily": [
    { "date": "2026-12-01", "label": "Dec 01", "is_weekend": false, "total": 5, "present": 4, "late": 1, "absent": 1, "on_leave": 0, "field_work": 0, "checked_out": 4, "rate": 80 }
  ],
  "by_department": [],
  "by_office": [],
  "by_staff": []
}
```

The individual endpoint returns `{ meta, summary, records }` with day-by-day rows.

### Exports

```bash
curl -L -o attendance.pdf \
  -H "Authorization: Bearer $TOKEN" \
  "http://localhost:8080/api/reports/export/pdf?date_from=2026-12-01&date_to=2026-12-15"

curl -L -o attendance.xlsx \
  -H "Authorization: Bearer $TOKEN" \
  "http://localhost:8080/api/reports/export/excel?date_from=2026-12-01&date_to=2026-12-15"
```

- PDF: `application/pdf`, A4 landscape, branded with the current palette.
- Excel: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`.
- Both apply the same scope and filters as the JSON report and log a `report.exported` activity entry.

---

## Activity logs

`GET /activity-logs` — requires `view_activity_logs`.

| Query | Description |
| --- | --- |
| `search` | Matches description/action/actor |
| `user_id` | Actor |
| `action` | e.g. `auth.login`, `attendance.checked_in`, `report.exported` |
| `date_from`, `date_to` | Inclusive date range |
| `per_page`, `page` | Pagination |

```json
{
  "id": 1201,
  "action": "attendance.ip_rejected",
  "description": "Rejected check-in from unauthorized IP 203.0.113.44",
  "subject_type": "App\\Models\\User",
  "subject_id": 24,
  "ip_address": "203.0.113.44",
  "properties": { "client_ip": "203.0.113.44" },
  "user": { "id": 24, "name": "Maria Santos", "level": "staff" },
  "created_at": "..."
}
```

---

## Scope enforcement

Scope is enforced on the server, independently of permissions.

| Actor | Departments | Offices | Staff | Attendance | Requests | Reports | Roles | IPs | Logs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Admin | All | All | All | All | All | All | All | ✅ | ✅ |
| Department | Own dept | Own dept | Own dept | Own dept | Own dept | Own dept | Scoped, ≤ own permissions | — | — |
| Office | Own dept | Own office | Own office | Own office | Own office | Own office | — | — | — |
| Staff | Own | Own | Self | Own | Own | — | — | — | — |

Additional rules:

- A department user creating an office user must select an office inside their department.
- An office user creating staff is forced to their own office.
- Approvals require the request to be inside the reviewer's scope **and** the `approve_*` permission.
- Out-of-scope IDs return `404` (not `403`) for scoped detail endpoints, which avoids leaking record existence.

---

## cURL quick start

```bash
BASE=http://localhost:8080/api

# 1. Login
TOKEN=$(curl -s -X POST "$BASE/login" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"login":"staff@attendance.test","password":"Password@123","device_name":"curl"}' \
  | jq -r '.data.token')

# 2. Check network + attendance state
curl -s "$BASE/attendance/status" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" | jq

# 3. Check in from an authorized network
curl -s -X POST "$BASE/attendance/check-in" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{}' | jq

# 4. Submit a permission request with photo evidence
curl -s -X POST "$BASE/permission-requests" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" \
  -F "type=personal" \
  -F "request_date=2026-12-16" \
  -F "start_time=13:00" \
  -F "end_time=15:30" \
  -F "reason=Bank appointment" \
  -F "photos[]=@evidence.jpg" | jq

# 5. History
curl -s "$BASE/attendance/history?per_page=10" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" | jq
```

### Admin examples

```bash
ADMIN=$(curl -s -X POST "$BASE/login" \
  -H "Accept: application/json" -H "Content-Type: application/json" \
  -d '{"login":"admin@attendance.test","password":"Password@123"}' | jq -r '.data.token')

# Organization overview
curl -s "$BASE/dashboard" -H "Authorization: Bearer $ADMIN" -H "Accept: application/json" | jq '.data.stats'

# Create a department
curl -s -X POST "$BASE/departments" \
  -H "Authorization: Bearer $ADMIN" -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"name":"Legal","code":"LEGAL","is_active":true}' | jq

# Add an authorized office IP range
curl -s -X POST "$BASE/company-ips" \
  -H "Authorization: Bearer $ADMIN" -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"label":"Legal office NAT","ip_address":"203.0.113.0/24","is_active":true}' | jq

# Export the monthly report
curl -L -o report.pdf \
  -H "Authorization: Bearer $ADMIN" \
  "$BASE/reports/export/pdf?date_from=2026-12-01&date_to=2026-12-31"
```

---

## Field reference

### User object (`UserResource`)

```json
{
  "id": 24,
  "name": "Maria Santos",
  "email": "staff@attendance.test",
  "username": "staff",
  "level": "staff",
  "employee_code": "STF-0001",
  "job_title": "Senior Accounts Specialist",
  "phone": "+63 917 555 0123",
  "avatar_url": "/api/users/24/avatar?v=8f14e45fce",
  "is_active": true,
  "department_id": 1,
  "office_id": 1,
  "last_login_at": "2026-12-15T08:00:00+08:00",
  "department": {},
  "office": {},
  "staff_profile": {},
  "roles": [],
  "role_names": ["Staff"],
  "permissions": ["view_dashboard", "view_attendance"],
  "created_at": "..."
}
```

### Office object (`OfficeResource`)

```json
{
  "id": 1,
  "department_id": 1,
  "name": "HQ Main Office",
  "code": "HQ-MAIN",
  "address": "100 Ayala Avenue",
  "city": "Makati City",
  "phone": "+63 2 8555 0101",
  "email": "main@attendance.test",
  "work_start_time": "08:00:00",
  "work_end_time": "17:00:00",
  "morning_start_time": "08:00:00",
  "morning_end_time": "12:00:00",
  "afternoon_start_time": "13:00:00",
  "afternoon_end_time": "17:00:00",
  "is_active": true,
  "staff_count": 3,
  "department": {},
  "created_at": "..."
}
```

### Company IP object

```json
{
  "id": 6,
  "label": "Head Office corporate NAT",
  "ip_address": "203.0.113.0/24",
  "office_id": 1,
  "department_id": null,
  "is_active": true,
  "notes": "Replace with the real public office IP.",
  "office": {},
  "department": null,
  "created_at": "..."
}
```

---

For setup, demo accounts, architecture, and operations, see [README.md](README.md).
