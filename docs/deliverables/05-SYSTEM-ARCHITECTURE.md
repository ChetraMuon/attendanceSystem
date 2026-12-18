# High-level System Flow & Architecture — លំហូរ និងស្ថាបត្យកម្មប្រព័ន្ធ

| Item | Value |
| --- | --- |
| Product | AttendanceHub — Attendance Tracking & Approval System |
| Version | 1.0 |
| Date | 2026-12-18 |
| Architecture style | Containerized three-tier web application: SPA frontend, stateless REST API, relational database + private file storage |
| Deployment | Docker Compose project `attendance-system` on a single host (`docker-compose.yml`) |
| Components | Edge Nginx, framework7 React SPA, Laravel 12 API (PHP-FPM), MySQL 8.4, phpMyAdmin 5 |
| Companion diagrams | `docs/diagrams/06-system-architecture.mmd` and `docs/diagrams/07-database-diagram.mmd` |

## សេចក្តីសង្ខេបជាភាសាខ្មែរ

ឯកសារនេះបង្ហាញស្ថាបត្យកម្ម និងលំហូរប្រព័ន្ធកម្រិតខ្ពស់ (High-level System Flow & Architecture) របស់ **AttendanceHub**។ អ្នកប្រើប្រាស់ប្រើ Browser ចូលទៅកាន់ Edge Nginx ដែលជាច្រកចូលតែមួយ (port 8080) ហើយ Nginx បញ្ជូនសំណើ `/api/*` ទៅ Laravel API (PHP-FPM) និងចែកចាយឯកសារ SPA (Framework7 React) សម្រាប់ផ្លូវផ្សេងៗ។ Laravel គ្រប់គ្រងសិទ្ធិ (Sanctum + RBAC + Policies) ហើយភ្ជាប់ទៅ MySQL និងផ្ទុកឯកសារឯកជនក្នុង Docker Volume។ phpMyAdmin (port 8081) និង MySQL (port 3307) ត្រូវបានបង្ហាញសម្រាប់ការគ្រប់គ្រង និងអភិវឌ្ឍន៍។ ឯកសារនេះរួមមាន ដ្យាក្រាមស្ថាបត្យកម្ម តារាងសមាសភាគ លំហូរសំណើ លំហូរការចូលវត្តមាន ពិធីការចាប់ផ្តើមប្រព័ន្ធ ស្រទាប់សុវត្ថិភាព និងការដាក់ឱ្យប្រើប្រាស់។

---

## 1. Architecture principles

1. **Single entry point** — Browser traffic enters through the edge Nginx (`:8080`). It routes `/api/*` to the Laravel API and everything else to the static SPA.
2. **Server-authoritative security** — Authentication (Sanctum bearer tokens), active-account checks, dynamic permissions, organizational scope, policies, validation, IP authorization, and lateness calculations are enforced in the Laravel backend. Frontend guards are UX only.
3. **Stateless API tier** — The PHP-FPM/Laravel container holds no session state in memory; state lives in MySQL (users, tokens, data) and the shared private storage volume (avatars, evidence). Multiple backend replicas could share these volumes and DB.
4. **Trusted client IP resolution** — Edge Nginx overwrites `X-Forwarded-For` and `X-Real-IP` with `$remote_addr`; Laravel trusts the proxy and validates the socket-derived IP. Clients cannot spoof their IP with headers.
5. **Private binary storage** — Evidence photos and avatars live on Laravel's private `local` disk in a named Docker volume and are streamed only through authorized API endpoints. They are never publicly linked.
6. **Data integrity by design** — Versioned migrations create constraints and indexes; multi-row state changes run in database transactions; decisions append immutable history rows (`request_approvals`); critical actions write to append-only `activity_logs`.
7. **Reproducible runtime** — Dockerfiles build the frontend (Node 22 + Vite) and backend (PHP 8.3 + Composer); Docker Compose starts MySQL with a health check, then backend entrypoint waits for DB, migrates, and optionally seeds demo data once.
8. **No location tracking** — GPS/location tables and columns were removed; attendance authorization is IP rules plus approved field-work exemption. Field work and permission requests retain photo evidence.

## 2. High-level system architecture

```mermaid
flowchart TB
    subgraph Users["Users"]
        Staff["Staff"]
        Officer["Office Head/Officer"]
        Dept["Department Head"]
        Admin["Super Admin"]
        DBA["DBA / IT administrator"]
    end

    subgraph EDGE["Access edge"]
        Browser["Desktop / mobile browser<br/>Framework7 React SPA"]
        Edge["Edge Nginx 1.27 · published :8080<br/>routes /api/* to PHP-FPM and /* to SPA<br/>login rate limit · overwrites forwarding headers<br/>security headers · client max body 25 MB"]
    end

    subgraph APP["Application layer"]
        FE["frontend container · Nginx :80<br/>built Vite SPA · static assets + fallback"]
        BE["backend container · PHP-FPM :9000 (not published)<br/>Laravel 12 REST API · Sanctum · middleware<br/>controllers · FormRequests · policies · services<br/>dompdf PDF · maatwebsite/excel XLSX"]
    end

    subgraph DATA["Data and storage layer"]
        MySQL[("MySQL 8.4 · host :3307<br/>business data · tokens · notifications · audit")]
        Files[("Named volume backend-storage<br/>private avatars and evidence photos")]
        Logs[("Named volume backend-logs")]
        PMA["phpMyAdmin 5 · host :8081"]
    end

    Staff --> Browser
    Officer --> Browser
    Dept --> Browser
    Admin --> Browser
    Browser -->|"HTTP :8080"| Edge
    Edge -->|"/* proxy"| FE
    Edge -->|"/api/* FastCGI"| BE
    FE -->|"HTML · JS · CSS"| Browser
    BE -->|"PDO / Eloquent"| MySQL
    BE -->|"authorized file read/write"| Files
    BE -->|"stderr application logs"| Logs
    BE -->|"PDF and Excel streams"| Edge
    BE -->|"notifications (DB)"| MySQL
    DBA -->|"SQL web admin :8081"| PMA
    PMA -->|"SQL"| MySQL
```

Rendered container diagram (source: `docs/diagrams/06-system-architecture.mmd`):

```mermaid
flowchart TB
    subgraph Clients["Client devices"]
        Browser["Desktop / mobile browser<br/>Framework7 React SPA"]
    end

    subgraph Host["Docker host · attendance-system bridge network"]
        Edge["nginx edge · :8080<br/>rate-limited /api/login<br/>overwrites X-Forwarded-For with real socket IP"]

        subgraph FrontendC["frontend container"]
            FE["Nginx 1.27<br/>built SPA + SPA fallback"]
        end

        subgraph BackendC["backend container · not published"]
            API["PHP-FPM 8.3 · Laravel 12<br/>Sanctum · policies · validation"]
            PDF["dompdf"]
            XLS["maatwebsite/excel"]
        end

        DB[("MySQL 8.4<br/>attendance · host :3307")]
        PMA["phpMyAdmin · :8081"]

        VDB[("volume mysql-data")]
        VFiles[("volume backend-storage<br/>avatars · request photos")]
        VLogs[("volume backend-logs")]
    end

    Browser -->|"HTTP :8080"| Edge
    Edge -->|"/api/* FastCGI"| API
    Edge -->|"/* reverse proxy"| FE
    FE -->|"SPA assets"| Browser
    API -->|"PDO / Eloquent"| DB
    API -->|"private local disk"| VFiles
    API -->|"logs"| VLogs
    API --> PDF
    API --> XLS
    DB --- VDB
    PMA -->|"SQL"| DB
```

## 3. Runtime components

| Component | Container / image | Build / config | Published port | Network | Storage | Health / restart |
| --- | --- | --- | --- | --- | --- | --- |
| Edge Nginx | `attendance-nginx` / `nginx:1.27-alpine` | `docker/nginx/nginx.conf` mounted read-only; backend source mounted read-only at `/var/www/html` for `index.php` | `APP_PORT` default `8080` → 80 | `attendance` bridge | Config mount; logs in container | `restart: unless-stopped`; depends on backend + frontend |
| Frontend | `attendance-frontend` / built from `docker/frontend/Dockerfile` | Stage 1 `node:22-alpine` runs `npm ci` + `npm run build` with `VITE_API_BASE_URL=/api`; stage 2 `nginx:1.27-alpine` with `docker/frontend/nginx.conf` | Not published; `expose: 80` | `attendance` | Static `/usr/share/nginx/html` inside image | `restart: unless-stopped` |
| Backend API | `attendance-backend` / built from `docker/php/Dockerfile` | `php:8.3-fpm-bookworm`; extensions pdo_mysql, mbstring, exif, pcntl, bcmath, gd, zip, intl, opcache; Composer dependencies; entrypoint script | Not published; `expose: 9000` | `attendance` | `backend-storage` → `/var/www/html/storage/app`; `backend-logs` → `/var/www/html/storage/logs` | `restart: unless-stopped`; starts after MySQL healthy |
| MySQL | `attendance-mysql` / `mysql:8.4` | `docker/mysql/my.cnf` mounted read-only; DB name/user/passwords from env | `MYSQL_PORT` default `3307` → 3306 | `attendance` | `mysql-data` → `/var/lib/mysql` | Healthcheck `mysqladmin ping` every 5s, 30 retries, 20s start period; `restart: unless-stopped` |
| phpMyAdmin | `attendance-phpmyadmin` / `phpmyadmin:5-apache` | `PMA_HOST=mysql`, `PMA_PORT=3306`, `UPLOAD_LIMIT=64M` | `PHPMYADMIN_PORT` default `8081` → 80 | `attendance` | Stateless | `restart: unless-stopped`; starts after MySQL healthy |
| Browser SPA | User browser | Framework7 React 7 + React 18 + Vite 6, hash routing, Axios client, SVG charts | — | Public to edge `:8080` | Browser `localStorage` (token, cached user) | — |

Docker networks and volumes:

- Network: `attendance-system_attendance` (bridge). Containers resolve each other by service name: `mysql`, `backend`, `frontend`, `nginx`, `phpmyadmin`.
- Volumes: `mysql-data`, `backend-storage`, `backend-logs` — declared in `docker-compose.yml` and removed only with explicit `docker compose down -v`.
- Environment: root `.env` supplies `APP_KEY`, DB credentials, ports, timezone, `ATTENDANCE_GRACE_MINUTES`, `APP_SEED`, and optional mail settings; `MAIL_MAILER=log` in the Compose backend environment.

## 4. System flow

### 4.1 End-to-end request flow (authenticated API call)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant SPA as React SPA
    participant Edge as Edge Nginx
    participant API as Laravel API
    participant DB as MySQL
    participant FS as Private storage
    User->>SPA: Trigger action in workspace
    SPA->>Edge: HTTP request /api/... with Bearer token
    Edge->>API: FastCGI to backend:9000,<br/>X-Forwarded-For = real socket IP
    API->>API: auth:sanctum, active, level and permission middleware
    API->>DB: Load user, roles, direct permissions and scoped record
    DB-->>API: Rows
    API->>API: FormRequest validation and policy/scope check
    API->>DB: Transaction: write change and append audit/history
    API->>FS: Read or write private file when evidence/avatar involved
    FS-->>API: Authorized file stream or path
    API->>DB: Commit and insert notification where required
    API-->>Edge: JSON envelope (or PDF/Excel/file stream)
    Edge-->>SPA: HTTP response with security headers
    SPA-->>User: Update UI, toast, or download
```

### 4.2 Attendance check-in flow with IP enforcement

```mermaid
sequenceDiagram
    autonumber
    actor Staff
    participant SPA as Attendance page
    participant Edge as Edge Nginx
    participant API as AttendanceController
    participant IP as IpAuthorizationService
    participant DB as MySQL
    Staff->>SPA: Check in
    SPA->>Edge: POST /api/attendance/check-in (Bearer token)
    Edge->>API: FastCGI with $remote_addr as X-Forwarded-For
    API->>API: auth:sanctum, active, level staff or office
    API->>DB: Load active office schedule and today's attendance
    API->>IP: Match real client IP against active applicable rules
    IP->>DB: Read global, department and office IP rules
    alt Rule matched
        IP-->>API: Matched rule
    else No rule matched
        IP-->>API: No match
        API->>DB: Approved department-managed field work for today?
        alt Exemption exists
            DB-->>API: Qualifying field-work record
        else No exemption
            API->>DB: Append attendance.ip_rejected activity log
            API-->>SPA: 403 unauthorized network
            SPA-->>Staff: Unauthorized network modal
        end
    end
    API->>API: Determine session number and late minutes vs start + grace
    API->>DB: Save attendance timestamp, real IP, status and minutes
    API->>DB: Append attendance.check_in activity log
    API-->>SPA: 201 attendance summary
    SPA-->>Staff: Refresh today's sessions and status
```

### 4.3 Startup and deployment flow

```mermaid
sequenceDiagram
    autonumber
    actor Operator as Operator
    participant Compose as Docker Compose
    participant MySQL as mysql container
    participant BE as backend container
    participant FE as frontend container
    participant Edge as nginx container
    Operator->>Compose: docker compose up -d --build
    Compose->>MySQL: Start MySQL 8.4 with mysql-data volume
    MySQL-->>Compose: Healthcheck mysqladmin ping passes
    Compose->>BE: Start backend after MySQL healthy
    BE->>BE: Entrypoint waits for DB port, ensures storage dirs
    BE->>MySQL: Run php artisan migrate --force
    BE->>MySQL: If user count is 0 and APP_SEED=true, seed demo data once
    BE->>BE: Clear caches and start php-fpm on :9000
    Compose->>FE: Start frontend with built Vite assets
    Compose->>Edge: Start edge Nginx publishing :8080
    Operator->>Edge: GET / and GET /api/health
    Edge-->>Operator: SPA HTML and health JSON
```

Notes:

- MySQL health check controls backend/phpMyAdmin start ordering; backend entrypoint also performs its own PDO wait loop.
- Seeding is skipped when the `users` table already contains rows, preserving existing data such as user-created offices.
- `php artisan optimize:clear` runs on every backend start so config/cache changes in `.env` take effect.

### 4.4 Data and control flow summary

```mermaid
flowchart LR
    subgraph ACTORS["Users"]
        U1["Staff"]
        U2["Office Head/Officer"]
        U3["Department Head"]
        U4["Super Admin"]
    end

    subgraph SYSTEM["AttendanceHub"]
        AUTH["Authentication<br/>Sanctum tokens · active account"]
        AUTHZ["Authorization<br/>levels · permissions · policies · scope"]
        ATT["Attendance<br/>IP rules · AM/PM sessions · late/work minutes"]
        REQ["Requests<br/>permission requests · field work · approvals"]
        RPT["Reports<br/>daily/monthly/yearly/staff · PDF/Excel"]
        NOTIF["Notifications<br/>in-app"]
        AUDIT["Activity log<br/>append-only"]
    end

    subgraph DATA["Data"]
        D1[("MySQL<br/>users · org · roles · attendance<br/>requests · approvals · audit")]
        D2[("Private files<br/>avatars · evidence photos")]
        D3[("Company IP rules<br/>global · department · office")]
    end

    U1 --> AUTH
    U2 --> AUTH
    U3 --> AUTH
    U4 --> AUTH
    AUTH --> AUTHZ
    AUTHZ --> ATT
    AUTHZ --> REQ
    AUTHZ --> RPT
    AUTHZ --> AUDIT
    D3 --> ATT
    ATT --> D1
    ATT --> D2
    REQ --> D1
    REQ --> D2
    RPT --> D1
    REQ --> NOTIF
    NOTIF --> D1
    ATT --> AUDIT
    REQ --> AUDIT
    RPT --> AUDIT
    AUDIT --> D1
    D1 --> U1
    D1 --> U2
    D1 --> U3
    D1 --> U4
```

## 5. Frontend architecture (`frontend/`)

| Concern | Implementation |
| --- | --- |
| Build | Vite 6 production build (`npm run build`) copied into the frontend Nginx image; dev base URL is `/api` via `VITE_API_BASE_URL` |
| UI framework | React 18 + Framework7 7 components/CSS, responsive desktop/tablet/mobile layout, brand palette primary `#0c8442`, secondary `#01a4df` |
| Routing | Hash-based routes (`frontend/src/hooks/useHashRoute.js`): `#/dashboard`, `#/attendance`, `#/permission-requests`, `#/field-work`, `#/reports`, `#/staff`, `#/staff/add`, `#/departments`, `#/offices`, `#/department-users`, `#/office-users`, `#/roles`, `#/company-ips`, `#/activity-logs`, `#/profile`, `#/notifications` |
| Access control | `AuthContext` bootstraps `GET /api/me` and exposes `hasPermission`; `permissions.js` defines `NAV_SECTIONS`, `ROUTE_ACCESS`, `canAccessRoute`; `App.jsx` renders `AccessDenied` when the guard is not met |
| API client | Axios instance (`src/api/client.js`) with `baseURL=/api`, 30s timeout, JSON headers, request interceptor attaching `Authorization: Bearer <token>`; 401 response clears session and returns to `#/login` |
| Session storage | Token and user cached in `localStorage` (`attendance_token`, `attendance_user`); boot flow validates token with `/me`; logout calls API and clears local state |
| State and data | `AuthContext`, `AppDataContext` (reference/shared data), `ToastContext`; page-level API hooks (`useApi`), debounced filters, loading/empty/error states |
| Secure images | `useSecureImageUrl`/avatar component loads images via Axios with the bearer token as blobs; initials fallback when no photo; object URLs revoked on cleanup |
| Charts and reports | Custom SVG charts; reports page handles daily/monthly/yearly/staff views, filters, and blob downloads for PDF/Excel |
| Error handling | Standard API error envelope; validation errors mapped to form fields; inline alerts and toasts |

## 6. Backend architecture (`backend/`)

| Layer | Location | Responsibility |
| --- | --- | --- |
| Routes | `routes/api.php` | Public `/api/health`, throttled `/api/login`; authenticated group with Sanctum + `active`; route-level `permission:*` middleware; resource routes |
| Middleware | Laravel auth/Sanctum, `EnsureAccountIsActive` (`active` alias), `EnsurePermission` (`permission:*`) | Reject inactive accounts; check effective permission on every protected request |
| Controllers | `app/Http/Controllers` | Auth/profile/avatar, dashboard, departments, offices, staff, organization users, staff positions, assignment titles, roles, permissions, company IPs, attendance, permission requests, field work, notifications, reports, activity logs, reference data |
| Validation | `app/Http/Requests` | Login, change password, profile, department/office/IP/staff/user/role, permission request store, field-work store, approve/reject requests; office schedule ordering and CIDR validation |
| Policies | `app/Policies` | `DepartmentPolicy`, `OfficePolicy`, `UserPolicy`, `PermissionRequestPolicy`, `FieldWorkRequestPolicy` — scope, ownership, pending state, self-approval protection |
| Domain services | `app/Services` | `IpAuthorizationService` (rule matching), `ReportService` (aggregation/exports), `DashboardService` (role-scoped dashboard metrics), `RequestNotifier` (in-app notifications), `ActivityLogger` (audit trail) |
| Models | `app/Models` | Eloquent models with relations, casts, status constants, scopes (`applicableTo`, `approvedDepartmentAssignmentForAttendance`, etc.), soft deletes |
| API resources | `app/Http/Resources` | Consistent record shapes for users, attendance, requests, notifications, roles, etc. |
| Support | `app/Support/Permissions.php` | Canonical permission groups/slugs used by seeders and role editor |
| Auth | Laravel Sanctum `personal_access_tokens` | Bearer token issuance/revocation; token abilities are not used for authorization (dynamic permissions are checked per request) |
| Exports | `barryvdh/laravel-dompdf` (PDF), `maatwebsite/excel` (XLSX), PDF Blade views | Stream report exports to authorized managers |
| File storage | `Storage::disk('local')` | Private avatars and evidence files in `storage/app/private` (Docker volume `backend-storage`); authorized stream endpoints |
| Audit | `ActivityLogger` + `activity_logs` | Append-only event entries with actor, action, subject, IP, user agent, JSON properties |
| Config | `.env` via Compose environment | `APP_KEY`, DB, `ATTENDANCE_GRACE_MINUTES`, `ATTENDANCE_TIMEZONE`, `APP_SEED`, `MAIL_MAILER=log`, `FILESYSTEM_DISK=local`, `SESSION_DRIVER=database`, `CACHE_STORE=database`, `QUEUE_CONNECTION=database` |

API response contract: `{ "success": bool, "message": string, "data": ..., "meta": {...}, "errors": {...} }`. Paginated lists return arrays in `data` plus `meta`.

## 7. Data architecture and storage flow

- **Operational database (MySQL 8.4)** — Stores identity, organization, RBAC, company IP rules, attendance sessions, requests, approvals, notifications, and audit logs. Schema and data dictionary are detailed in [`04-DATABASE-WORKFLOW.md`](04-DATABASE-WORKFLOW.md). Database timezone is `+08:00`; application timezone is `Asia/Manila`.
- **Private file storage (`backend-storage` volume)** — Laravel `local` disk at `/var/www/html/storage/app` (private path); avatars, permission evidence, and field-work evidence. DB stores relative paths and metadata only. Access always goes through an authenticated, policy-checked API stream.
- **MySQL data volume (`mysql-data`)** — Persistent InnoDB data and logs for the `attendance` database.
- **Logs volume (`backend-logs`)** — Laravel/container logs (stderr also used per `LOG_CHANNEL=stderr`; `LOG_LEVEL=warning` by default).
- **Backups** — A complete backup must capture a consistent MySQL dump/volume snapshot plus the `backend-storage` volume. Restoring only the DB would leave avatar/evidence paths pointing to missing files and vice versa.

## 8. Security architecture

| Control | Where implemented | Effect |
| --- | --- | --- |
| Password hashing | Laravel auth | No plaintext password storage |
| Bearer token authentication | Sanctum; Axios interceptor | Every protected API call requires a valid token; logout revokes token |
| Inactive-account block | `active` middleware | Deactivated accounts lose API access even with a token |
| Dynamic RBAC | `permission` middleware; user effective permissions union of level/role/direct grants; admin bypass | Server-side check for every capability; role/grant changes effective immediately on next request |
| Organizational scope | Controllers, queries, policies | Staff self; office office; department department; admin all; cross-scope reads/writes rejected |
| Self-approval prevention | Policies/controllers | Requester cannot approve/reject own permission request or field work |
| Request validation | FormRequests/controllers | Field types, dates, time ordering, enums, file type/size/count, CIDR syntax, duplicate and sequence constraints |
| Trusted client IP | Edge Nginx overwrites `X-Forwarded-For`/`X-Real-IP` with `$remote_addr`; Laravel trusts this proxy | IP-based attendance cannot be spoofed via request headers |
| Login rate limiting | Nginx `limit_req_zone` 10 r/min burst 5 on `/api/login`; Laravel throttle | Brute-force mitigation |
| Security headers | Edge Nginx | `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `server_tokens off` |
| Hidden PHP-FPM / DB | Compose `expose` only; no published backend port | Internal services unreachable directly from outside the Docker network except published MySQL/phpMyAdmin admin ports |
| Private binaries | `local` disk + authorized stream endpoints | Evidence and avatars not publicly enumerable; unauthorized requests get `403`/`404` |
| Audit trail | `activity_logs` (actor, action, subject, IP, user agent, JSON properties) | Accountability for logins, attendance, rejections, approvals, CRUD, exports |

Deployment hardening recommendations (beyond the current development Compose file):

- Terminate HTTPS with a TLS certificate at or in front of the edge Nginx; redirect HTTP to HTTPS and consider HSTS.
- Do not expose phpMyAdmin publicly; restrict port `8081` by firewall/VPN or disable it in production.
- Restrict MySQL port `3307` to trusted hosts or remove the host port mapping in production; keep DB credentials strong and secret-managed.
- Rotate `APP_KEY`, database passwords, and demo accounts; disable demo seeding (`APP_SEED=false`) for production.
- Consider storing the bearer token in memory/secure cookie patterns instead of `localStorage` if the threat model requires XSS-resilient sessions; currently XSS risk is mitigated by React escaping and CSP absence should be reviewed for production.
- Add a Content-Security-Policy, monitor container logs, and configure centralized log/alert collection.

## 9. Reliability, operations, and troubleshooting

| Operation | Command / behaviour |
| --- | --- |
| Start stack | `docker compose up -d --build` in repository root (Docker Desktop/Engine with Compose v2) |
| Check status | `docker compose ps`; all five containers running, `attendance-mysql` healthy |
| App URL | `http://localhost:8080` (SPA); health at `http://localhost:8080/api/health` |
| phpMyAdmin | `http://localhost:8081` (uses MySQL service credentials) |
| MySQL host access | `127.0.0.1:3307` (credentials from `.env`) |
| Logs | `docker compose logs -f backend`, `... nginx`, `... mysql`; backend also logs to stderr and `backend-logs` volume |
| Rebuild after PHP change | `docker compose up -d --build backend` |
| Rebuild after frontend change | `npm.cmd run build` in `frontend/` or `docker compose up -d --build frontend` |
| Rebuild after nginx change | `docker compose up -d --build nginx` (or restart) |
| Migrations | Automatically applied by backend entrypoint (`php artisan migrate --force`); manual: `docker compose exec backend php artisan migrate --force` |
| Demo seeding | Automatic once on empty database when `APP_SEED=true`; skipped when users already exist; manual: `docker compose exec backend php artisan db:seed --force` (use with caution) |
| Stop stack | `docker compose down` (keeps named volumes/data); `docker compose down -v` deletes data volumes (irreversible) |
| Backups | Dump MySQL (`mysqldump` inside mysql container or from host `:3307`) and back up the `backend-storage` volume (e.g., temporary container tar) |

Failure isolation:

- If MySQL is unhealthy, backend/phpMyAdmin do not start until the health check passes.
- If backend is restarted, PHP-FPM resumes serving; persisted data remains in MySQL and volumes.
- If the frontend container is rebuilt, static assets are replaced, no data is lost.
- Nginx is the only published application entry point; if it fails, restart the `nginx` service.

## 10. Requirements-to-architecture traceability

| Concern | Architectural element | Reference |
| --- | --- | --- |
| User login, roles, dynamic permissions | Sanctum, `active` + `permission` middleware, `Permissions` support, `RoleSeeder`, `ROLE_ACCESS` | `03-USER-WORKFLOWS.md` §1, §7 |
| Organizational scoping | Controller query scopes + policies across levels | `03-USER-WORKFLOWS.md` §7, `01-BRD.md` §7 |
| Attendance capture and IP rules | `AttendanceController`, `IpAuthorizationService`, `CompanyIpAddress`, edge Nginx IP overwrite, office AM/PM schedules | `02-PROCESS-WORKFLOWS.md` §2, `04-DATABASE-WORKFLOW.md` §6.2 |
| Permission requests and field work | `PermissionRequestController`, `FieldWorkController`, policies, `request_approvals`, notifications | `02-PROCESS-WORKFLOWS.md` §3–§4 |
| Private photo and avatar handling | `local` disk, `backend-storage` volume, authorized stream endpoints | `04-DATABASE-WORKFLOW.md` §7.2 |
| Reports, exports | `ReportService`, `ReportController`, dompdf, maatwebsite/excel | `01-BRD.md` §5, `04-DATABASE-WORKFLOW.md` §9 |
| Auditability | `ActivityLogger`, `activity_logs` | `04-DATABASE-WORKFLOW.md` §8, §10 |
| Deployment | `docker-compose.yml`, Dockerfiles, entrypoint migration/seeding | `README.md`, this document §3, §4.3 |

## 11. Known constraints and proposed next steps

- Single-host Docker Compose deployment; no orchestrator, auto-scaling, or high-availability replication in MVP.
- No cancellation/withdrawal endpoint for pending permission requests or field work; terminal decisions are `approved`/`rejected` only.
- No email/SMS gateway; mail is logged only. Notifications are in-app.
- No GPS/geofencing or location tracking; removed from schema and UI flows.
- No attendance edit/delete endpoint; `manage_attendance` is seeded to manager roles as a reserved permission but no route currently enforces it (oversight reads use `view_attendance`).
- Frontend tests/CI pipeline and production TLS/observability are recommended post-MVP enhancements.
- Figma reconciliation for user flows remains pending until the Figma file/link is supplied (see `03-USER-WORKFLOWS.md` §8).
