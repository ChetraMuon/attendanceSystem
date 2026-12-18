# AttendanceHub

A complete, Dockerized attendance-tracking platform for organizations with **Admin → Department → Office → Staff** hierarchy. It combines a Laravel 12 REST API, a Framework7/React single-page app, MySQL, Nginx, and a private evidence store for photos — with dynamic role-based access control and company-IP-restricted check-in.

The interface uses the brand palette **primary `#0c8442`** and **secondary `#01a4df`** throughout, including the login screen, sidebar, charts, PDF exports, and favicon.

---

## Table of contents

- [Feature overview](#feature-overview)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Quick start](#quick-start)
- [Access URLs](#access-urls)
- [Demo accounts](#demo-accounts)
- [Demo organization](#demo-organization)
- [How attendance works](#how-attendance-works)
- [Roles and permissions](#roles-and-permissions)
- [Reports and exports](#reports-and-exports)
- [Project structure](#project-structure)
- [Configuration](#configuration)
- [Common operations](#common-operations)
- [Security notes](#security-notes)
- [Troubleshooting](#troubleshooting)
- [API documentation](#api-documentation)

---

## Feature overview

| Capability | Admin | Department | Office | Staff |
| --- | :---: | :---: | :---: | :---: |
| Dashboard with scoped KPIs and charts | All | Department | Office | Personal |
| Manage departments | ✅ | — | — | — |
| Create/manage offices | ✅ | Own department | — | — |
| Manage department users | ✅ | — | — | — |
| Manage office users | ✅ | Own department | — | — |
| Manage staff accounts | ✅ | Own department | Own office | — |
| Attendance check-in / check-out | — | — | — | ✅ |
| View attendance history | All | Department | Office | Own |
| Review permission requests | ✅ | Department | Office | Submit own |
| Field work (assign, confirm, review) | ✅ | Own department | Own office | Confirm assigned |
| Attendance reports and analytics | All | Department | Office | — |
| PDF / Excel exports | ✅ | Department | Office | — |
| Roles and permission editor | ✅ | Scoped | — | — |
| Company IP allow-list | ✅ | — | — | — |
| Activity / audit trail | ✅ | — | — | — |
| Notifications | ✅ | ✅ | ✅ | ✅ |
| Profile photo, profile and password management | ✅ | ✅ | ✅ | ✅ |

Scope is enforced **on the server** for every list, detail, report, approval, and mutation — the frontend only hides what the API would reject anyway.

---

## Tech stack

**Backend**
- PHP 8.3 / Laravel 12.77 REST API
- Laravel Sanctum bearer-token authentication
- MySQL 8.4 + Eloquent ORM
- `spatie`-style dynamic RBAC implemented locally: fixed user levels + roles + direct permissions
- `barryvdh/laravel-dompdf` for PDF reports
- `maatwebsite/excel` for XLSX exports
- Private `local` disk for evidence and profile photos, streamed through authorized endpoints

**Frontend**
- React 18 + Vite 6
- Framework7 7 components and CSS
- Axios API client with token interceptors
- Hash-based routing
- Custom SVG charts
- Responsive layout for desktop, tablet, and mobile

**Infrastructure**
- Docker Compose: `nginx`, `backend` (PHP-FPM), `frontend` (Nginx static build), `mysql`, `phpmyadmin`
- Edge Nginx terminates HTTP, proxies `/api` to PHP-FPM, everything else to the SPA
- MySQL host port `3307`, app on `8080`, phpMyAdmin on `8081`

---

## Architecture

```
                         ┌──────────────────────────────┐
  Browser  ────────────▶ │  nginx :80  (published 8080) │
                         └──────────────┬───────────────┘
                                        │
                 ┌──────────────────────┴──────────────────────┐
                 │ /api/*                                      │ /*
                 ▼                                             ▼
      ┌─────────────────────┐                       ┌─────────────────────┐
      │ backend (PHP-FPM)   │                       │ frontend (Nginx)    │
      │ Laravel 12 API      │                       │ Framework7/React SPA│
      │ Sanctum, RBAC, IP   │                       │ Vite production dist│
      └──────────┬──────────┘                       └─────────────────────┘
                 │ PDO
                 ▼
      ┌─────────────────────┐        ┌────────────────────────────┐
      │ MySQL 8.4 (3307)    │        │ Private evidence storage   │
      │ users, attendance,  │        │ storage/app (Docker volume)│
      │ requests, IP rules  │        │ streamed via API + token   │
      └─────────────────────┘        └────────────────────────────┘
```

- Only the edge Nginx is published (plus MySQL/phpMyAdmin for development). The PHP-FPM container is **not** exposed.
- Nginx overwrites `X-Forwarded-For` / `X-Real-IP` with the real socket address, so clients cannot spoof their IP.
- Photos are never publicly linked; the SPA fetches them as blobs with the Sanctum token.

---

## Quick start

### Requirements

- Docker Desktop / Docker Engine + Docker Compose v2
- Ports `8080`, `8081`, and `3307` free (configurable in `.env`)

### 1. Configure environment

```bash
cp .env.example .env
```

Generate an application key and paste it into `.env`:

```bash
php -r "echo 'base64:'.base64_encode(random_bytes(32)).PHP_EOL;"
```

Edit `.env`:

```dotenv
APP_NAME=AttendanceHub
APP_PORT=8080
APP_URL=http://localhost:8080
APP_KEY=base64:...your generated key...
APP_SEED=true

DB_DATABASE=attendance
DB_USERNAME=attendance
DB_PASSWORD=change_this_database_password
DB_ROOT_PASSWORD=change_this_root_password
MYSQL_PORT=3307

ATTENDANCE_GRACE_MINUTES=10
ATTENDANCE_TIMEZONE=Asia/Manila
```

> `APP_SEED=true` seeds the demo organization the first time the database is empty. Set it to `false` for a clean production database.

### 2. Build and start

```bash
docker compose up -d --build
```

The backend entrypoint waits for MySQL, runs `php artisan migrate --force`, and seeds demo data only when the `users` table is empty.

### 3. Open the app

Go to **http://localhost:8080** and sign in with a demo account below.

### 4. Stop / reset

```bash
docker compose down          # stop containers, keep data
docker compose down -v       # stop and DELETE database + evidence volumes
```

---

## Access URLs

| Service | URL |
| --- | --- |
| Application (SPA + API) | http://localhost:8080 |
| API health check | http://localhost:8080/api/health |
| phpMyAdmin | http://localhost:8081 |
| MySQL (host) | `127.0.0.1:3307` — database/user/password from `.env` |

---

## Demo accounts

All demo accounts use the same password: **`Password@123`**

| Level | Email | Password | Username | Scope |
| --- | --- | --- | --- | --- |
| Admin | `admin@attendance.test` | `Password@123` | `admin` | Entire organization |
| Department | `department@attendance.test` | `Password@123` | `department` | Head Office (HQ) |
| Office | `office@attendance.test` | `Password@123` | `office` | HQ Main Office |
| Staff | `staff@attendance.test` | `Password@123` | `staff` | HQ Main Office |

Additional seeded office managers:

| Email | Office |
| --- | --- |
| `office.annex@attendance.test` | HQ Annex |
| `office.finance@attendance.test` | Finance Downtown |
| `office.north@attendance.test` | Finance North |
| `office.operations@attendance.test` | Operations Warehouse |

Additional seeded staff (same password): `juan.staff@`, `ana.staff@`, `carlo.staff@`, `liza.staff@`, `paulo.staff@`, `grace.staff@`, `mark.staff@`, `sofia.staff@`, `daniel.staff@` — all `@attendance.test`.

> Change or delete demo accounts before any real deployment.

---

## Demo organization

- **Departments:** Head Office (HQ), Finance (FIN), Operations (OPS)
- **Offices:** HQ Main Office, HQ Annex, Finance Downtown, Finance North, Operations Warehouse
- **Staff:** 10 seeded staff across the offices
- **Attendance:** 30 days of realistic present/late/absent records for reports and charts
- **Requests:** pending, approved, and rejected permission requests plus field-work requests, each with generated supporting photos
- **Notifications:** unread items for office, department, and staff accounts
- **IP allow-list:** localhost, private LAN/VPN ranges, and example public office ranges (see below)

### Seeded IP rules

| Label | CIDR / IP | Notes |
| --- | --- | --- |
| Localhost (development) | `127.0.0.1` | Local Docker testing |
| IPv6 localhost | `::1` | Local Docker testing |
| Demo private LAN | `192.168.0.0/16` | Remove in production |
| Demo private network 10.x | `10.0.0.0/8` | Remove in production |
| Docker bridge (demo) | `172.16.0.0/12` | Allows local check-in through Docker's published port |
| Head Office corporate NAT | `203.0.113.0/24` | Replace with the real office IP |
| Finance public office IP | `198.51.100.10` | Example single static IP |

Rules can be office-scoped or department-scoped; an office rule only applies to users assigned to that office. **Remove the demo private/Docker rules and add your real public office IPs in production.**

---

## How attendance works

### Two check-in sessions per day

A staff member can record up to two sessions:

1. `check_in_at` → `check_out_at`
2. `check_in_at_2` → `check_out_at_2`

`worked_minutes` accumulates both sessions. Each office has a morning and afternoon schedule. The first check-in is measured against the morning start and the second against the afternoon start, plus `ATTENDANCE_GRACE_MINUTES` (default 10 minutes). Weekends and approved leave/field work are handled by the reporting layer.

### Company-IP enforcement

Every attendance request is validated server-side:

1. The API resolves the client IP from the real socket (Nginx overwrites forwarding headers).
2. `IpAuthorizationService` matches it against active rules using exact IPv4/IPv6 or CIDR matching.
3. Rules may be global, department-scoped, or office-scoped; a scoped rule applies only to matching users.
4. If no rule matches, check-in/check-out is rejected with **HTTP 403** and an explanatory payload.
5. The frontend detects the blocked response and opens a **“Check-in blocked by network”** dialog showing the detected IP, with **Recheck network** and **Got it** actions. A banner and network pill also show the current restriction state.

Blocked response example:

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

### Photo evidence

- Check-in/check-out can include optional notes and remain restricted by authorized company IP addresses.
- Permission and field-work requests accept up to **3 photos** (`jpg/jpeg/png/webp`, max 5 MB each).
- Photos are stored on the private disk and served only through authorized routes (`/permission-requests/{id}/photos/{photo}`, `/field-work/{id}/photos/{photo}`).

### Profile photos

- Every user can upload or remove their own profile photo from **My Profile** (JPG, PNG, or WebP, max 2 MB).
- Photos are stored on the private `local` disk; `avatar_url` points to the authorized `GET /users/{user}/avatar` route.
- The SPA fetches photos as authenticated blobs, so profile images appear in the sidebar, top bar, staff directory, attendance, requests, reports, and activity logs without exposing the bearer token in an `<img>` URL.
- Avatars follow the same organizational scope as the rest of the user data and fall back to initials when no photo is available.

### Approval workflow

- Permission requests start as `pending`; office/department/admin approvers in scope can approve or reject with an optional comment.
- Field work is assigned by managers to active staff in their scope using a department assignment title. The assigned staff member confirms the assignment; managers can also approve or reject it. Staff cannot create new field-work assignments.
- An approved field-work assignment created by a department-level manager in the staff member's department grants an attendance IP exemption on the work date.
- Every decision creates a `request_approvals` row, notifies the relevant user, and writes an activity-log entry.
- Department users see only their department; office users see only their office.
- Cancellation/withdrawal and attendance edit endpoints are not exposed in the MVP; pending records are resolved by an approver.

---

## Roles and permissions

### Model

- Each user has a fixed **level**: `admin`, `department`, `office`, or `staff`.
- Users can hold one or more **roles**; roles carry permissions.
- **Direct permissions** can be granted on top of roles.
- Effective permission = union of role permissions + direct permissions.
- Organization scope is separate from permissions: even with `view_reports`, a department user only sees their own department.

### Seeded roles

| Role | Level | Summary |
| --- | --- | --- |
| Super Admin | admin | All permissions, entire organization |
| Department Manager | department | Offices, office users, staff, approvals, reports, scoped role management |
| Office Manager | office | Staff, attendance, approvals, reports within one office |
| Staff | staff | Check-in/out, own requests and history |

### Permission groups

- **Dashboard:** `view_dashboard`
- **Organization:** `manage_departments`, `manage_department_users`, `manage_offices`, `manage_office_users`, `manage_staff`
- **Attendance:** `view_attendance`, `manage_attendance`
- **Permission requests:** `view_permission_requests`, `approve_permission_requests`, `submit_permission_requests`
- **Field work:** `view_field_work`, `approve_field_work`, `submit_field_work`
- **Reports:** `view_reports`, `export_reports`
- **Administration:** `manage_roles`, `manage_company_ips`, `view_activity_logs`

Admins can create custom roles and toggle permissions in the UI. Non-admin managers can only assign roles/permissions at or below their own level and within their scope.

---

## Reports and exports

Reports are computed by `ReportService` and scoped automatically:

- **Attendance report** — range summary, daily series, department/office breakdowns, per-staff rows.
- **Daily / monthly / yearly** presets.
- **Individual staff report** — day-by-day record for one staff member (max 366 days).
- Filters: `date_from`, `date_to`, `department_id`, `office_id`, `user_id`, `status`.
- **PDF** — landscape A4, branded green, generated with dompdf.
- **Excel** — XLSX via maatwebsite/excel.
- Exports are permission-gated by `export_reports` and recorded in the activity log.

Default range is the current month through today. Ranges longer than 366 days or inverted dates return `422`.

---

## Project structure

```
.
├── backend/                     Laravel 12 API
│   ├── app/
│   │   ├── Exports/             Excel export classes
│   │   ├── Http/
│   │   │   ├── Controllers/     REST endpoints
│   │   │   ├── Middleware/      auth-active and permission guards
│   │   │   ├── Requests/        validation
│   │   │   └── Resources/       API transformers
│   │   ├── Models/              Eloquent models
│   │   ├── Notifications/       database notifications
│   │   ├── Policies/            model-level authorization
│   │   ├── Services/            attendance, IP, reports, dashboard, audit
│   │   └── Support/             API envelope, permission registry
│   ├── database/
│   │   ├── migrations/          schema
│   │   └── seeders/             permissions, roles, demo data
│   ├── resources/views/reports/ PDF template
│   └── routes/api.php           complete API contract
├── frontend/                    Framework7 + React SPA
│   ├── src/
│   │   ├── api/                 Axios client + error mapping
│   │   ├── components/          shared UI, attendance panel, dialogs
│   │   ├── context/             auth, app data, toasts
│   │   ├── hooks/               hash router, API hook
│   │   ├── layout/              shell, sidebar, topbar
│   │   ├── pages/               all screens
│   │   ├── styles/              theme tokens and modules
│   │   └── utils/               permissions, formatting
│   └── public/                  favicon
├── docker/
│   ├── frontend/                Vite build + static Nginx
│   ├── mysql/                   MySQL config (timezone)
│   ├── nginx/                   edge proxy
│   └── php/                     PHP-FPM image, entrypoint, php.ini
├── docker-compose.yml
├── .env.example
├── README.md
└── API_DOCUMENTATION.md
```

---

## Configuration

### Root `.env` (used by Docker Compose)

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_NAME` | `AttendanceHub` | Display name |
| `APP_PORT` | `8080` | Published HTTP port |
| `APP_URL` | `http://localhost:8080` | Public URL |
| `APP_ENV` | `production` | Laravel environment |
| `APP_DEBUG` | `false` | Debug output |
| `APP_KEY` | — | **Required** Laravel key |
| `APP_TIMEZONE` | `Asia/Manila` | PHP timezone |
| `APP_SEED` | `true` | Seed when DB has no users |
| `DB_*` | `attendance` / `attendance_secret` | MySQL credentials |
| `DB_ROOT_PASSWORD` | `root_secret` | MySQL root password |
| `MYSQL_PORT` | `3307` | Published MySQL port |
| `DB_TIMEZONE` | `+08:00` | MySQL session timezone |
| `PHPMYADMIN_PORT` | `8081` | Published phpMyAdmin port |
| `ATTENDANCE_GRACE_MINUTES` | `10` | Late grace period |
| `ATTENDANCE_TIMEZONE` | `Asia/Manila` | Attendance day boundary |
| `LOG_LEVEL` | `warning` | Laravel log level |

All other Laravel settings (session, cache, queue, filesystem) are injected by `docker-compose.yml`. The backend image is built from the repository root, so no separate `backend/.env` is needed for Docker.

---

## Common operations

```bash
# Status and health
docker compose ps
docker compose logs -f backend nginx frontend

# Artisan
docker compose exec backend php artisan migrate:status
docker compose exec backend php artisan migrate --force
docker compose exec backend php artisan db:seed --force
docker compose exec backend php artisan tinker
docker compose exec backend php artisan optimize:clear

# Rebuild only the SPA after frontend changes
docker compose up -d --build frontend

# Rebuild the API after backend changes
docker compose up -d --build backend

# Full rebuild
docker compose up -d --build

# Reset all data (destructive)
docker compose down -v
docker compose up -d --build
```

**Re-seeding note:** the entrypoint seeds only when `users` is empty. To re-run demo data on an existing database:

```bash
docker compose exec backend php artisan db:seed --force
```

Seeders use `updateOrCreate`, so re-running is safe and idempotent for demo records.

### Local frontend development (optional)

```bash
cd frontend
npm install
npm run dev
```

Point the dev server at the API with `VITE_API_BASE_URL=http://localhost:8080/api` if you are not using the Docker edge proxy. Production builds are created inside Docker with `VITE_API_BASE_URL=/api`.

---

## Security notes

- **Do not trust client IPs.** The edge Nginx overwrites `X-Forwarded-For` and `X-Real-IP`; Laravel trusts only that single proxy. Never expose PHP-FPM directly.
- **Token auth:** Sanctum bearer tokens; tokens are revoked on password change (except the current one).
- **Rate limiting:** login is limited to 10/min per login+IP and 25/min per IP; the API allows 120/min per user/IP.
- **Authorization:** every protected route uses `auth:sanctum` + active-account middleware + permission middleware; policies and scoped queries enforce organization boundaries.
- **Private evidence and avatars:** photos live outside the web root and are streamed only after authorization checks.
- **Audit trail:** logins, check-ins, approvals, CRUD changes, report exports, and IP rejections are recorded with actor, IP, and metadata.
- **Validation:** all mutations use Form Requests; passwords require at least 8 characters; photo uploads are MIME- and size-limited.
- **Production hardening checklist:**
  1. Change `APP_KEY`, database passwords, and all demo passwords.
  2. Set `APP_SEED=false` and `APP_DEBUG=false`.
  3. Remove demo IP ranges (`127.0.0.1`, `::1`, `192.168.0.0/16`, `10.0.0.0/8`, `172.16.0.0/12`) and add real public office IPs.
  4. Remove or firewall the published MySQL (`3307`) and phpMyAdmin (`8081`) ports.
  5. Terminate TLS in front of the edge Nginx and set secure cookies/HSTS as appropriate.
  6. Back up the `mysql-data` and `backend-storage` volumes.
  7. Rotate or delete unused API tokens.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `MissingAppKeyException` / 500 on boot | Set a valid `APP_KEY` in root `.env`, then `docker compose up -d --build`. |
| App container keeps restarting | `docker compose logs backend` — usually DB credentials or a pending migration. |
| Login returns 422 | Check email/username and password; demo password is `Password@123`. |
| Login returns 429 | Rate limit hit; wait a minute or restart the backend container. |
| “Check-in blocked by network” | Your current egress IP is not in the allow-list. Add it under **Company IPs** as admin, or connect to the office network. The dialog shows the detected IP. |
| Check-in works in browser but not on phone | The phone must be on an allowed company network (office Wi-Fi/VPN), or have an approved department field-work assignment for today. Location permission is not used. |
| Photos return 401/403 | The SPA must send the bearer token; direct browser URLs are intentionally denied. |
| Reports empty | Check the selected range and scope; staff accounts cannot access reports by design. |
| Port already in use | Change `APP_PORT`, `MYSQL_PORT`, or `PHPMYADMIN_PORT` in `.env` and restart. |
| Frontend changes not visible | `docker compose up -d --build frontend` (or hard-refresh the browser). |
| MySQL client cannot connect | Use host `127.0.0.1`, port `3307`, and the credentials from `.env`. |

---

## API documentation

See **[API_DOCUMENTATION.md](API_DOCUMENTATION.md)** for the full endpoint reference, authentication flow, payload examples, filtering, pagination, error codes, and cURL quick start.

---

## Verification

The following flows were exercised end-to-end during development:

- Login/`/me`/logout and inactive-account rejection
- Staff check-in, check-out, duplicate-session handling, and unauthorized-IP blocking with the alert dialog
- Department/office scoping for staff, attendance, requests, and reports
- Permission request submission and manager-assigned field work with photos, staff confirmation/approval, notifications, and photo streaming
- Profile photo upload/removal and avatar rendering across staff, attendance, requests, reports, and logs
- Admin CRUD for departments, offices, company IPs, custom roles, and users
- Attendance summary, PDF (`%PDF`) and Excel (`PK`) exports
- Activity logs and permission denials for out-of-scope roles
- Responsive UI at desktop and mobile widths with zero browser console errors
