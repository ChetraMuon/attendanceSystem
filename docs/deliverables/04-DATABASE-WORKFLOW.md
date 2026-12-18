# Database Workflow & Data Structure — លំហូរទិន្នន័យ និងរចនាសម្ព័ន្ធទិន្នន័យ

| Item | Value |
| --- | --- |
| Product | AttendanceHub — Attendance Tracking & Approval System |
| Version | 1.0 |
| Date | 2026-12-18 |
| Database engine | MySQL 8.4, database `attendance`, app timezone `Asia/Manila`, DB timezone `+08:00` |
| Persistence | Eloquent models + versioned migrations in `backend/database/migrations`; private file disk for binaries |
| Companion diagrams | `docs/diagrams/05-er-diagram.mmd`, `07-database-diagram.mmd` |
| Schema reference | `DATABASE_STRUCTURE.md` |

## សេចក្តីសង្ខេបជាភាសាខ្មែរ

ឯកសារនេះពិពណ៌នាលំហូរទិន្នន័យ (Database Workflow) និងរចនាសម្ព័ន្ធទិន្នន័យ (Data Structure) របស់ **AttendanceHub**។ ទិន្នន័យត្រូវបានបញ្ចូលតាមរយៈ API ដែលមានការផ្ទៀងផ្ទាត់នៅខាង Server (FormRequest validation) បន្ទាប់មករក្សាទុកក្នុង MySQL តាមរយៈ Eloquent និងប្រតិបត្តិការ Transaction។ រូបថតភស្តុតាង និងរូបថតប្រវត្តិរូបមិនរក្សាទុកក្នុង Database ទេ គឺរក្សាទុកក្នុង Private Disk ហើយ Database រក្សាទុកតែ Path ប៉ុណ្ណោះ។ ឯកសារនេះរួមមាន៖ ដ្យាក្រាមលំហូរទិន្នន័យ (DFD) កម្រិត 0 និងកម្រិត 1 ដ្យាក្រាមទំនាក់ទំនងអង្គភាព (ERD) វចនានុក្រមទិន្នន័យ ច្បាប់ផ្ទៀងផ្ទាត់ សន្ទស្សន៍ និងដែនកំណត់ ព្រមទាំងលំហូរការអាន/កែប្រែទិន្នន័យតាមម៉ូឌុល។

---

## 1. Database environment and conventions

| Item | Detail |
| --- | --- |
| Engine / version | MySQL 8.4 (Docker service `mysql`, container `attendance-mysql`) |
| Database name | `attendance` (configurable via `DB_DATABASE`) |
| Host access | `127.0.0.1:3307` (mapped to container `3306`) |
| Charset / collation | Laravel default `utf8mb4` / `utf8mb4_unicode_ci` |
| App timezone | `Asia/Manila` (`APP_TIMEZONE`), DB timezone `+08:00` |
| Storage volume | Docker named volume `mysql-data` |
| File volume | Docker named volume `backend-storage` mounted for Laravel private `local` disk |
| Migrations | `backend/database/migrations/*.php`, applied automatically by backend entrypoint (`php artisan migrate --force`) |
| Seeders | `DatabaseSeeder` seeds demo organization, accounts, IP rules, attendance, and requests only when the database is empty |
| Primary keys | Auto-increment `BIGINT` (`id`) for business tables; `UUID` for `notifications.id`; `email` composite key for `password_reset_tokens` |
| Timestamps | `created_at`, `updated_at` on business tables |
| Soft deletes | `users`, `departments`, `offices`, `company_ip_addresses`, `permission_requests`, `field_work_requests` |
| Naming | `snake_case` tables and columns; FK columns `<entity>_id`; status/type stored as short strings |
| Data access | Eloquent models, query builder, `DB::transaction`, eager loading, API Resources |

The Laravel framework tables `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `sessions`, and `password_reset_tokens` are present for framework support but are not core business entities.

## 2. Data workflow overview

```mermaid
flowchart LR
    A["1. Data Input<br/>Forms, JSON API, multipart uploads,<br/>server-side request context"] --> B["2. Validation<br/>FormRequest rules, authorization,<br/>scope checks, IP/CIDR checks,<br/>file type and size limits"]
    B --> C["3. Storage<br/>MySQL transactions via Eloquent;<br/>files on private local disk;<br/>paths stored in DB"]
    C --> D["4. Modification<br/>Approve, reject, confirm,<br/>check in/out, CRUD, soft delete;<br/>immutable approval + audit rows"]
    D --> E["5. Retrieval<br/>Scoped queries, eager loading,<br/>pagination, aggregates,<br/>PDF/Excel exports, authorized files"]
    E --> F["6. Presentation<br/>JSON API envelope to<br/>Framework7 React SPA"]
```

1. **Input** — Browser SPA submits JSON or `multipart/form-data` over HTTPS/HTTP with a Sanctum bearer token. The real client IP is taken from the socket address at Nginx; client-supplied forwarding headers are never trusted.
2. **Validation** — Laravel FormRequests and controller checks validate required fields, types, dates, time ordering, enum values, uniqueness, ownership, organizational scope, IP authorization, and photo rules. Failures return `422`; authorization failures return `403`.
3. **Storage** — Eloquent writes inside transactions where multiple rows/files change together. Uploaded photos are stored on the private `local` disk first; if the transaction fails, stored files are cleaned up.
4. **Modification** — State changes happen only through defined endpoints. Request decisions append rows to `request_approvals` and update request status/reviewer in one transaction. Deletes use soft deletes for the listed business entities; activity evidence and audit logs remain.
5. **Retrieval** — Queries apply role-based organizational scopes (`self` / `office` / `department` / `all`), eager-load needed relations to avoid N+1, paginate lists (default 15–20, max 100), and return `{success, message, data, meta, errors}`. Reports aggregate attendance, approved permission requests, and approved field work. Exports stream generated PDF/Excel files.
6. **Presentation** — Authorized metadata is returned as JSON. Images are streamed as authenticated blobs from private storage through authorized routes, never public URLs.

## 3. Conceptual Data Flow Diagram (DFD)

> Mermaid has no strict DFD symbol set. In the diagrams below: rectangles = external entities, circles = processes, cylinders = data stores. Process and store numbers map to the tables described in §4–§5.

### 3.1 Context diagram (DFD level 0)

```mermaid
flowchart LR
    Staff["Staff<br/>external entity"]
    Officer["Office Head/Officer<br/>external entity"]
    Dept["Department Head<br/>external entity"]
    Admin["Super Admin<br/>external entity"]
    System(("AttendanceHub System<br/>Laravel API + MySQL +<br/>private storage"))

    Staff -->|"credentials, check-in/out,<br/>permission request,<br/>field-work confirmation"| System
    System -->|"attendance status, request status,<br/>notifications, own records"| Staff

    Officer -->|"credentials, staff data,<br/>approval decisions,<br/>field-work assignments"| System
    System -->|"office attendance, requests,<br/>reports, exports, notifications"| Officer

    Dept -->|"credentials, office/user data,<br/>roles, approval decisions"| System
    System -->|"department attendance, reports,<br/>exports, notifications"| Dept

    Admin -->|"credentials, organization config,<br/>roles, company IPs, audit queries"| System
    System -->|"organization-wide data, reports,<br/>exports, activity logs"| Admin
```

### 3.2 Level 1 DFD — processes and data stores

```mermaid
flowchart LR
    Staff["Staff"]
    Officer["Office Head/Officer"]
    Dept["Department Head"]
    Admin["Super Admin"]

    subgraph PROC["Processes"]
        P1(("P1<br/>Authenticate and<br/>authorize access"))
        P2(("P2<br/>Manage organization<br/>and accounts"))
        P3(("P3<br/>Capture attendance<br/>and validate IP"))
        P4(("P4<br/>Manage permission<br/>requests"))
        P5(("P5<br/>Manage field work"))
        P6(("P6<br/>Generate reports<br/>and exports"))
        P7(("P7<br/>Notify and<br/>audit actions"))
    end

    subgraph STORE["Data stores"]
        D1[("D1 Users and organization<br/>users · departments · offices<br/>staff_positions · staff_profiles")]
        D2[("D2 Access control<br/>roles · permissions · user_roles<br/>role_permissions · user_permissions<br/>personal_access_tokens")]
        D3[("D3 company_ip_addresses")]
        D4[("D4 attendances")]
        D5[("D5 permission_requests<br/>permission_photos<br/>request_approvals")]
        D6[("D6 field_work_requests<br/>field_work_photos<br/>assignment_titles")]
        D7[("D7 notifications")]
        D8[("D8 activity_logs")]
        D9[("D9 Private file storage<br/>avatars · evidence photos")]
    end

    Staff -->|"credentials"| P1
    Officer -->|"credentials"| P1
    Dept -->|"credentials"| P1
    Admin -->|"credentials"| P1
    P1 -->|"managed records,<br/>approvals, confirmations"| P2
    P1 -->|"check-in/out requests"| P3
    P1 -->|"request submissions<br/>and decisions"| P4
    P1 -->|"assignments, confirmations<br/>and decisions"| P5
    P1 -->|"report filters and<br/>export requests"| P6
    P1 -->|"session result and<br/>effective permissions"| Staff
    P1 -->|"session result and<br/>effective permissions"| Officer
    P1 -->|"session result and<br/>effective permissions"| Dept
    P1 -->|"session result and<br/>effective permissions"| Admin
    P1 -->|"issue or verify token"| D2
    P1 -->|"read active user,<br/>level and scope"| D1
    P1 -->|"authentication audit"| P7

    Officer -->|"staff records and<br/>office decisions"| P2
    Dept -->|"office, user, role<br/>and department decisions"| P2
    Admin -->|"organization, role,<br/>IP and account changes"| P2
    P2 -->|"write organization<br/>and user records"| D1
    P2 -->|"write roles and grants"| D2
    P2 -->|"write IP rules"| D3
    P2 -->|"configuration audit"| P7

    D1 -->|"office schedule, staff<br/>office assignment"| P3
    D3 -->|"active IP rules"| P3
    D6 -->|"approved field-work<br/>exemption for today"| P3
    D4 -->|"today's attendance state"| P3
    P3 -->|"create/update attendance<br/>with server IP and timestamps"| D4
    P3 -->|"IP rejection and<br/>attendance audit"| P7

    Staff -->|"permission request with<br/>optional photos"| P4
    Officer -->|"request decision"| P4
    Dept -->|"request decision"| P4
    Admin -->|"request decision"| P4
    D1 -->|"requester scope<br/>and approvers"| P4
    P4 -->|"request status,<br/>reviewer, approval row"| D5
    D5 -->|"scoped request list<br/>and evidence metadata"| P4
    P4 -->|"store/read evidence<br/>files"| D9
    P4 -->|"submission/decision<br/>notifications and audit"| P7

    Officer -->|"field-work assignment"| P5
    Dept -->|"field-work assignment"| P5
    Admin -->|"field-work assignment"| P5
    Staff -->|"assignment confirmation"| P5
    Officer -->|"field-work decision"| P5
    Dept -->|"field-work decision"| P5
    Admin -->|"field-work decision"| P5
    D1 -->|"assignee must be active<br/>staff in scope"| P5
    D6 -->|"assignment title, assignments<br/>and evidence metadata"| P5
    P5 -->|"new/updated assignment,<br/>confirmation, approval row"| D6
    P5 -->|"store/read evidence<br/>files"| D9
    P5 -->|"assignment/decision<br/>notifications and audit"| P7

    Officer -->|"filters and exports"| P6
    Dept -->|"filters and exports"| P6
    Admin -->|"filters and exports"| P6
    D4 -->|"attendance aggregates"| P6
    D5 -->|"approved permission<br/>request days"| P6
    D6 -->|"approved field-work days"| P6
    P6 -->|"report data, PDF/Excel<br/>download"| Officer
    P6 -->|"report data, PDF/Excel<br/>download"| Dept
    P6 -->|"report data, PDF/Excel<br/>download"| Admin
    P6 -->|"export audit"| P7

    P7 -->|"write notification"| D7
    D7 -->|"user notifications"| P7
    P7 -->|"notifications"| Staff
    P7 -->|"notifications"| Officer
    P7 -->|"notifications"| Dept
    P7 -->|"notifications"| Admin
    P7 -->|"append audit entries"| D8
    D8 -->|"audit trail query"| Admin
```

### 3.3 Process-to-data mapping

| Process | Primary inputs | Primary tables/files | Primary endpoints |
| --- | --- | --- | --- |
| P1 Authenticate & authorize | Email/username, password, bearer token | `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `user_permissions`, `personal_access_tokens`, `activity_logs` | `POST /api/login`, `GET /api/me`, `POST /api/logout`, `POST /api/change-password`, `PUT /api/profile`, `POST|DELETE /api/profile/avatar` |
| P2 Organization & accounts | Department/office/user/staff/role/IP payloads | `departments`, `offices`, `staff_positions`, `assignment_titles`, `users`, `staff_profiles`, `roles`, `user_roles`, `user_permissions`, `company_ip_addresses` | `/api/departments`, `/api/offices`, `/api/staff`, `/api/department-users`, `/api/office-users`, `/api/roles`, `/api/company-ips`, `/api/staff-positions`, `/api/assignment-titles` |
| P3 Attendance capture | Check-in/out request, server IP, office schedule, IP rules, approved field work | `attendances`, `company_ip_addresses`, `offices`, `field_work_requests` | `GET /api/attendance/status`, `POST /api/attendance/check-in`, `POST /api/attendance/check-out`, `GET /api/attendance/history`, `GET /api/attendance/today` |
| P4 Permission requests | Request fields, optional photos, approve/reject comment | `permission_requests`, `permission_photos`, `request_approvals`, private files | `/api/permission-requests`, `/approve`, `/reject`, `/photos/{photo}` |
| P5 Field work | Assignee, assignment title, destination, date, time range, photos, confirm/approve/reject | `field_work_requests`, `field_work_photos`, `assignment_titles`, `request_approvals`, private files | `/api/field-work`, `/confirm`, `/approve`, `/reject`, `/photos/{photo}` |
| P6 Reports & exports | Filters (date, department, office, staff, status) | reads `attendances`, `permission_requests`, `field_work_requests`, `users`, `departments`, `offices` | `/api/reports/daily`, `/monthly`, `/yearly`, `/staff/{user}`, `/reports/export/pdf`, `/reports/export/excel` |
| P7 Notifications & audit | Process events | `notifications`, `activity_logs` | `/api/notifications`, `/notifications/unread-count`, `/notifications/{id}/read`, `/notifications/read-all`, `/api/activity-logs` |

## 4. Data dictionary (entity catalogue)

| # | Table | Purpose | Key columns | Relationships / constraints |
| --- | --- | --- | --- | --- |
| 1 | `departments` | Organization department | `id`, `name`, `code`, `description`, `email`, `phone`, `address`, `is_active`, `deleted_at` | `code` unique; parent of offices, department users, roles, positions, titles, attrs; soft delete |
| 2 | `offices` | Office under a department with AM/PM schedule | `id`, `department_id`, `name`, `code`, `address`, `city`, `phone`, `email`, `work_start_time`, `work_end_time`, `morning_start_time`, `morning_end_time`, `afternoon_start_time`, `afternoon_end_time`, `is_active`, `deleted_at` | `code` unique; `department_id` → `departments.id` cascade; `work_start_time` mirrors morning start, `work_end_time` mirrors afternoon end; soft delete |
| 3 | `users` | Accounts for all four levels | `id`, `name`, `email`, `username`, `password`, `level`, `department_id`, `office_id`, `staff_position_id`, `employee_code`, `job_title`, `phone`, `avatar_path`, `is_active`, `last_login_at`, `deleted_at` | `email` unique; `username` unique nullable; `employee_code` unique nullable; FKs → `departments`, `offices`, `staff_positions` (null on delete); indexes on `(level, is_active)`, `(office_id, level)`; soft delete |
| 4 | `staff_profiles` | Extended HR profile for staff | `id`, `user_id` (unique), `employee_code` (unique), `designation`, `date_of_birth`, `gender`, `address`, `city`, `emergency_contact_name`, `emergency_contact_phone`, `join_date`, `photo_path` | `user_id` → `users.id` cascade; 1:0..1 with user |
| 5 | `staff_positions` | Department-managed position titles | `id`, `department_id`, `created_by`, `title`, `is_active` | `department_id` → `departments.id` cascade; `created_by` → `users.id` null on delete; unique `(department_id, title)`; users reference via `staff_position_id` null on delete |
| 6 | `assignment_titles` | Department-managed field-work titles | `id`, `department_id`, `created_by`, `title`, `is_active` | `department_id` → `departments.id` cascade; unique `(department_id, title)`; assignments reference via `assignment_title_id` null on delete |
| 7 | `roles` | Dynamic roles | `id`, `name`, `slug`, `level`, `department_id`, `description`, `is_system` | `slug` unique; `level` indexed; `department_id` → `departments.id` cascade; unique default roles seeded as `is_system=true` |
| 8 | `permissions` | Permission slugs grouped for UI | `id`, `name`, `slug`, `group`, `description` | `slug` unique; canonical list in `App\Support\Permissions` |
| 9 | `role_permissions` | Role→permission mapping | `id`, `role_id`, `permission_id` | FKs cascade delete; unique `(role_id, permission_id)` |
| 10 | `user_roles` | User→role mapping | `id`, `user_id`, `role_id` | FKs cascade delete; unique `(user_id, role_id)` |
| 11 | `user_permissions` | Direct user grants/denials | `id`, `user_id`, `permission_id`, `granted` | FKs cascade delete; unique `(user_id, permission_id)`; `granted=true` adds, `false` removes from effective union |
| 12 | `personal_access_tokens` | Sanctum bearer tokens | `id`, `tokenable_type`, `tokenable_id`, `name`, `token` (unique), `abilities`, `last_used_at`, `expires_at` | Polymorphic to `users`; token revoked on logout |
| 13 | `company_ip_addresses` | Authorized attendance networks | `id`, `label`, `ip_address`, `office_id`, `department_id`, `created_by`, `is_active`, `notes`, `deleted_at` | `ip_address` stores exact IPv4/IPv6 or CIDR; nullable office/department for global scope; FKs null on delete; soft delete |
| 14 | `attendances` | One record per user per date with two sessions | `id`, `user_id`, `department_id`, `office_id`, `attendance_date`, `check_in_at`, `check_out_at`, `check_in_at_2`, `check_out_at_2`, `check_in_ip`, `check_out_ip`, `check_in_ip_2`, `check_out_ip_2`, `status`, `late_minutes`, `worked_minutes`, `notes` | Unique `(user_id, attendance_date)`; `user_id` cascade; dept/office null on delete; status `present`/`late`; indexes for date/status/scope |
| 15 | `permission_requests` | Leave/time-away requests | `id`, `user_id`, `department_id`, `office_id`, `type`, `request_date`, `start_time`, `end_time`, `reason`, `description`, `status`, `submitted_at`, `reviewed_by`, `reviewed_at`, `review_comment`, `deleted_at` | `user_id` cascade; scope dept/office null on delete; `reviewed_by` → users null on delete; status `pending`/`approved`/`rejected`; composite indexes; soft delete |
| 16 | `permission_photos` | Evidence metadata for permission requests | `id`, `permission_request_id`, `path`, `original_name`, `mime_type`, `size` | `permission_request_id` cascade; file bytes on private local disk |
| 17 | `field_work_requests` | Manager-assigned off-site work | `id`, `user_id`, `department_id`, `office_id`, `assignment_title_id`, `title`, `destination`, `work_date`, `start_time`, `expected_end_time`, `description`, `status`, `assigned_by`, `submitted_at`, `reviewed_by`, `reviewed_at`, `review_comment`, `deleted_at` | `user_id` cascade; `assigned_by` → users null on delete; `reviewed_by` → users null on delete; `assignment_title_id` → assignment_titles null on delete; status `pending`/`approved`/`rejected`; composite indexes; soft delete |
| 18 | `field_work_photos` | Evidence metadata for field work | `id`, `field_work_request_id`, `path`, `original_name`, `mime_type`, `size` | `field_work_request_id` cascade; file bytes on private local disk |
| 19 | `request_approvals` | Approval/rejection history for both request types | `id`, `requestable_type`, `requestable_id`, `approver_id`, `action`, `comment` | Polymorphic to permission/field-work requests; `approver_id` → users null on delete; append-only history |
| 20 | `activity_logs` | Security and accountability trail | `id`, `user_id`, `action`, `description`, `subject_type`, `subject_id`, `ip_address`, `user_agent`, `properties` (JSON) | `user_id` → users null on delete; append-only via `ActivityLogger`; indexed by action, subject, date |
| 21 | `notifications` | In-app notifications | `id` (UUID), `notifiable_type`, `notifiable_id`, `type`, `data`, `read_at` | Polymorphic to users; indexed by notifiable + `read_at`; no email/SMS delivery in MVP |
| 22 | Framework tables | `sessions`, `password_reset_tokens`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs` | Standard Laravel schema | Support only; not business workflow entities |

Removed by migration `2026_12_15_000003_remove_all_location_tracking_tables`: `attendance_locations` table and all `latitude`, `longitude`, `accuracy`, `location_address` columns on permission requests, field-work requests, and offices. Attendance authorization is now exclusively IP and approved field-work based.

## 5. Entity Relationship Diagram (ERD)

Conceptual ERD with cardinality (also available as `docs/diagrams/05-er-diagram.mmd`):

```mermaid
erDiagram
    DEPARTMENT ||--o{ OFFICE : contains
    DEPARTMENT |o--o{ USER : employs
    OFFICE |o--o{ USER : hosts
    DEPARTMENT ||--o{ STAFF_POSITION : defines
    STAFF_POSITION |o--o{ USER : assigned_to
    USER ||--o| STAFF_PROFILE : has
    USER ||--o{ USER_ROLE : receives
    ROLE ||--o{ USER_ROLE : assigned
    ROLE ||--o{ ROLE_PERMISSION : grants
    PERMISSION ||--o{ ROLE_PERMISSION : included_in
    USER ||--o{ USER_PERMISSION : overrides
    PERMISSION ||--o{ USER_PERMISSION : granted_by
    USER ||--o{ ATTENDANCE : checks
    DEPARTMENT |o--o{ ATTENDANCE : scopes
    OFFICE |o--o{ ATTENDANCE : scopes
    DEPARTMENT |o--o{ COMPANY_IP_ADDRESS : owns
    OFFICE |o--o{ COMPANY_IP_ADDRESS : owns
    USER |o--o{ COMPANY_IP_ADDRESS : creates
    USER ||--o{ PERMISSION_REQUEST : submits
    DEPARTMENT |o--o{ PERMISSION_REQUEST : scopes
    OFFICE |o--o{ PERMISSION_REQUEST : scopes
    USER |o--o{ PERMISSION_REQUEST : reviews
    PERMISSION_REQUEST ||--o{ PERMISSION_PHOTO : has
    PERMISSION_REQUEST ||--o{ REQUEST_APPROVAL : logs
    USER ||--o{ FIELD_WORK_REQUEST : assigned_to
    USER |o--o{ FIELD_WORK_REQUEST : assigns
    USER |o--o{ FIELD_WORK_REQUEST : reviews
    DEPARTMENT |o--o{ FIELD_WORK_REQUEST : scopes
    OFFICE |o--o{ FIELD_WORK_REQUEST : scopes
    ASSIGNMENT_TITLE |o--o{ FIELD_WORK_REQUEST : classifies
    DEPARTMENT ||--o{ ASSIGNMENT_TITLE : defines
    USER |o--o{ ASSIGNMENT_TITLE : creates
    FIELD_WORK_REQUEST ||--o{ FIELD_WORK_PHOTO : has
    FIELD_WORK_REQUEST ||--o{ REQUEST_APPROVAL : logs
    USER |o--o{ ACTIVITY_LOG : performs
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ PERSONAL_ACCESS_TOKEN : authenticates

    DEPARTMENT {
        bigint id PK
        string name
        string code UK
        string email
        string phone
        text address
        boolean is_active
    }

    OFFICE {
        bigint id PK
        bigint department_id FK
        string name
        string code UK
        string city
        string phone
        time morning_start_time
        time morning_end_time
        time afternoon_start_time
        time afternoon_end_time
        boolean is_active
    }

    USER {
        bigint id PK
        string name
        string email UK
        string username UK
        string level
        bigint department_id FK
        bigint office_id FK
        bigint staff_position_id FK
        string employee_code UK
        string job_title
        string avatar_path
        boolean is_active
    }

    STAFF_PROFILE {
        bigint id PK
        bigint user_id FK
        string employee_code UK
        string designation
        date date_of_birth
        string gender
        date join_date
        string photo_path
    }

    STAFF_POSITION {
        bigint id PK
        bigint department_id FK
        bigint created_by FK
        string title
        boolean is_active
    }

    ROLE {
        bigint id PK
        string name
        string slug UK
        string level
        bigint department_id FK
        boolean is_system
    }

    PERMISSION {
        bigint id PK
        string name
        string slug UK
        string group
    }

    USER_ROLE {
        bigint id PK
        bigint user_id FK
        bigint role_id FK
    }

    ROLE_PERMISSION {
        bigint id PK
        bigint role_id FK
        bigint permission_id FK
    }

    USER_PERMISSION {
        bigint id PK
        bigint user_id FK
        bigint permission_id FK
        boolean granted
    }

    ATTENDANCE {
        bigint id PK
        bigint user_id FK
        bigint department_id FK
        bigint office_id FK
        date attendance_date
        datetime check_in_at
        datetime check_out_at
        datetime check_in_at_2
        datetime check_out_at_2
        string status
        int late_minutes
        int worked_minutes
    }

    COMPANY_IP_ADDRESS {
        bigint id PK
        string label
        string ip_address
        bigint office_id FK
        bigint department_id FK
        bigint created_by FK
        boolean is_active
    }

    PERMISSION_REQUEST {
        bigint id PK
        bigint user_id FK
        bigint department_id FK
        bigint office_id FK
        string type
        date request_date
        time start_time
        time end_time
        string reason
        string status
        bigint reviewed_by FK
        datetime reviewed_at
    }

    PERMISSION_PHOTO {
        bigint id PK
        bigint permission_request_id FK
        string path
        string mime_type
        bigint size
    }

    FIELD_WORK_REQUEST {
        bigint id PK
        bigint user_id FK
        bigint department_id FK
        bigint office_id FK
        bigint assignment_title_id FK
        string title
        string destination
        date work_date
        string status
        bigint assigned_by FK
        bigint reviewed_by FK
    }

    FIELD_WORK_PHOTO {
        bigint id PK
        bigint field_work_request_id FK
        string path
        string mime_type
        bigint size
    }

    ASSIGNMENT_TITLE {
        bigint id PK
        bigint department_id FK
        bigint created_by FK
        string title
        boolean is_active
    }

    REQUEST_APPROVAL {
        bigint id PK
        string requestable_type
        bigint requestable_id
        bigint approver_id FK
        string action
        text comment
    }

    ACTIVITY_LOG {
        bigint id PK
        bigint user_id FK
        string action
        string description
        string subject_type
        bigint subject_id
        string ip_address
    }

    NOTIFICATION {
        uuid id PK
        string notifiable_type
        bigint notifiable_id
        string type
        datetime read_at
    }

    PERSONAL_ACCESS_TOKEN {
        bigint id PK
        string tokenable_type
        bigint tokenable_id
        string name
        string token UK
        datetime expires_at
    }
```

Physical table map with all key columns: `docs/diagrams/07-database-diagram.mmd`.

### 5.1 Relationship and delete-behaviour summary

| Parent → Child | Cardinality | FK behaviour | Notes |
| --- | --- | --- | --- |
| `departments` → `offices` | 1 : N | cascade on delete | Office requires a department |
| `departments` → `users` | 1 : N | null on delete | User retains account if department removed |
| `offices` → `users` | 1 : N | null on delete | Required for attendance capture |
| `staff_positions` → `users` | 1 : N | null on delete | Optional position for staff |
| `users` → `staff_profiles` | 1 : 0..1 | cascade on delete | `user_id` unique |
| `users` / `roles` ↔ `user_roles` | N : M | cascade on delete | Unique pair |
| `roles` / `permissions` ↔ `role_permissions` | N : M | cascade on delete | Unique pair |
| `users` / `permissions` ↔ `user_permissions` | N : M | cascade on delete | Direct grant/deny |
| `users` → `attendances` | 1 : N | cascade on delete | Unique per `(user_id, attendance_date)` |
| `users` → `permission_requests` | 1 : N | cascade on delete | Scoped by nullable dept/office |
| `permission_requests` → `permission_photos` | 1 : N | cascade on delete | Binary on private disk |
| `users` → `field_work_requests` | 1 : N (assignee) | cascade on delete | `assigned_by` and `reviewed_by` are separate user FKs, null on delete |
| `assignment_titles` → `field_work_requests` | 1 : N | null on delete | Required at assignment creation, may become null if title removed |
| Request → `request_approvals` | 1 : N | polymorphic, no FK to request | Append-only decision history; works for both request tables |
| `users` → `activity_logs` | 1 : N | null on delete | Log rows retained for audit |
| `users` → `notifications` | 1 : N | polymorphic | UUID notification id |

## 6. Data input and validation

All business validation is server-side in `backend/app/Http/Requests` and controllers. Key rules:

### 6.1 Authentication, profile, and organization

| Data | Validation / rule |
| --- | --- |
| Login | Email or username; password required; rate-limited `throttle:login`; inactive account rejected; token issued via Sanctum |
| Profile update | Name/contact fields validated; only self editable |
| Change password | Current password verified; new password confirmed and hashed |
| Avatar | Image `jpg/jpeg/png/webp`, max 2048 KB; stored under `avatars/{user_id}` on private `local` disk; old file deleted on replace/remove |
| Department create/update | Name, unique code, optional description/email/phone/address, active flag; admin only |
| Office create/update | Department (in scope), unique code, name, address/city/contact, `morning_start_time`, `morning_end_time`, `afternoon_start_time`, `afternoon_end_time`, active flag; schedule order validated (morning start < morning end ≤ afternoon start < afternoon end); legacy `work_start_time` and `work_end_time` synchronized |
| Staff / department user / office user create/update | Name, email unique, optional username unique, level fixed by endpoint, department/office in manager scope, staff position, employee code, job title, phone, active flag, optional password; role and permission assignments validated against assignable scope |
| Password reset / toggle active | Scope-checked; hashed password; activity log entry |
| Role create/update | Name, unique slug, level, optional department scope; permissions synchronized from canonical slug list |
| Staff position / assignment title | Department-level manager only, for their own department; non-empty title, unique per department; active flag. Other authenticated users can list active titles scoped to their department (admin lists all) |
| Company IP | Label; `ip_address` required and valid IPv4/IPv6 or CIDR (prefix range validated); optional `office_id`/`department_id` existing; active flag; notes; missing scope = global |

### 6.2 Attendance

| Data | Validation / rule |
| --- | --- |
| Client IP | Taken from server socket (`$request->ip()`), Nginx overwrites forwarding headers with `$remote_addr`; never accepted from request body |
| Eligibility | Account must be `staff` or `office` level; must belong to an active office |
| Authorization | Real IP must match an active applicable rule: global, department-wide, or office-specific (office rule prioritized; exact IPv4/IPv6 or CIDR); otherwise an approved field-work request assigned by a department-level manager in the staff member's department for today grants exemption |
| Session sequence | Up to 2 sessions; session 2 check-in requires session 1 check-out; check-out requires check-in; neither possible after both sessions complete |
| Timestamps | Server-side `now()` in `Asia/Manila` |
| Late calculation | Session 1 compares to `offices.morning_start_time`; session 2 to `offices.afternoon_start_time`; grace minutes from `ATTENDANCE_GRACE_MINUTES` (default 10); late minutes accumulate across sessions; status `late` if any lateness |
| Worked minutes | Session 1 = checkout 1 − checkin 1; session 2 = session 1 + (checkout 2 − checkin 2) |
| Recorded IPs | `check_in_ip`, `check_out_ip`, `check_in_ip_2`, `check_out_ip_2` store real client IP per action |
| Uniqueness | One row per `(user_id, attendance_date)`; duplicate/sequence conflicts return `409` |

### 6.3 Permission requests

| Data | Validation / rule |
| --- | --- |
| `type` | Required; one of `personal`, `sick`, `emergency`, `vacation`, `other` (reference data labels `personal`, `sick`, `emergency`, `vacation`, `other`) |
| `request_date` | Required date, today or later (`after_or_equal:today`) |
| `start_time`, `end_time` | Required `H:i`; `end_time` strictly after `start_time` |
| `reason` | Required string, max 255 |
| `description` | Optional text, max 2000 |
| `photos[]` | Optional array, max 3 files; each image `jpg/jpeg/png/webp`, max 5120 KB; stored on private `local` disk under `permission-requests/{user_id}`; metadata row in `permission_photos`; files removed if transaction fails |
| Status transition | Created `pending` with `submitted_at`; approve/reject only by authorized approver in scope, not requester, only while `pending`; terminal states `approved`/`rejected`; review comment stored for reject |
| Evidence read | Request owner and scoped viewers; streamed via authorized photo endpoint |

### 6.4 Field work

| Data | Validation / rule |
| --- | --- |
| Submission | Staff cannot submit; only non-staff with `submit_field_work` (seeded for office/department/admin) can assign |
| `user_id` | Required for non-staff; assignee must be active `staff` |
| Organizational scope | Office level only assigns staff in same office; department level only staff in same department; admin any active staff |
| `assignment_title_id` | Required; must be active and belong to the assignee's department; title text is copied to `field_work_requests.title` |
| `destination` | Required string max 255 |
| `work_date` | Required date, today or later |
| `start_time`, `expected_end_time` | Required `H:i`; `expected_end_time` strictly after `start_time` |
| `description` | Optional text max 2000 |
| `photos[]` | Optional up to 3; image `jpg/jpeg/png/webp`, max 5120 KB; private disk `field-work/{assignee_id}` |
| Assignment state | Created `pending`, `assigned_by` = manager, `submitted_at` set; assignee notified to confirm; `field_work.submitted` logged |
| Confirmation | Only assignee; assignment must be `pending` and `assigned_by` not null; sets `status=approved`, `reviewed_by=assignee`, `reviewed_at`, appends `request_approvals` row |
| Manager decision | `approve_field_work` permission; same-scope, not requester, only pending; approve/reject sets reviewer/time/comment and approval row |
| Attendance exemption | Query checks approved field work for the user on the date where `assigned_by` is a department-level manager whose `department_id` matches the staff member's department. Assignments created by office-level or admin accounts do not grant the exemption |

### 6.5 Reports and exports

| Input | Rule |
| --- | --- |
| Date / date range | Parsed as dates; applied server-side in app timezone |
| Organization filters | `department_id`, `office_id`, `user_id`, `staff_position_id`, `status` are validated and restricted by actor scope |
| Report output | Daily/monthly/yearly/staff aggregates; present from attendance (`check_in_at` not null); late from attendance status; approved permission and field work counted as accounted days; absence derived from working days (weekends excluded) minus present and approved away days; worked minutes summed |
| Exports | PDF via dompdf and Excel via maatwebsite/excel; require `export_reports`; each export logged |

## 7. Storage design and integrity

### 7.1 Relational storage

- **Transactions** are used for multi-row operations: submitting requests with photo metadata, approving/rejecting with status update + `request_approvals` row, assigning/confirming field work, role permission sync/assignments, user creation with profile/roles. Failed transactions roll back rows; photo files stored before a failed transaction are deleted in the catch path.
- **Soft deletes** preserve history for departments, offices, users, company IP addresses, permission requests, and field-work requests. Attendance rows are retained and not soft-deleted.
- **Unique constraints** protect natural keys and prevent duplicates: `users.email`, `users.username`, `users.employee_code`, `departments.code`, `offices.code`, `roles.slug`, `permissions.slug`, `attendances (user_id, attendance_date)`, role/permission mapping pairs, `request_approvals` is intentionally non-unique history, and `(department_id, title)` for positions and assignment titles.
- **Foreign keys** keep referential integrity while preserving historical records where appropriate (scope columns and reviewer columns are nullable with `nullOnDelete`; user-owned children cascade).
- **JSON** is used for `activity_logs.properties` to store contextual values (e.g., destination, work date, changed fields) and for `notifications.data`.
- **Append-only audit data** — `activity_logs` is written through `ActivityLogger`; `request_approvals` rows are added for each decision/confirmation; no update/delete API is exposed for these histories.

### 7.2 Binary file storage

| File type | Disk | Path pattern | Metadata rows | Access path |
| --- | --- | --- | --- | --- |
| Profile photo | `local` (private, named Docker volume) | `avatars/{user_id}/...` | `users.avatar_path` | `GET /api/users/{user}/avatar` with policy check (self or authorized viewer) |
| Permission evidence | `local` (private) | `permission-requests/{user_id}/...` | `permission_photos` | `GET /api/permission-requests/{id}/photos/{photo}` with policy/scope check |
| Field-work evidence | `local` (private) | `field-work/{assignee_id}/...` | `field_work_photos` | `GET /api/field-work/{id}/photos/{photo}` with policy/scope check |

- File metadata stored in DB: original filename, MIME type, and byte size alongside the relative disk path.
- Files are never exposed through a public web root; streaming uses `Storage::disk('local')` after authorization.
- Replacing an avatar deletes the previous file; removing an avatar clears the path and deletes the file.
- Application/container rebuilds do not lose files because `backend-storage` is a named volume, separate from `backend` code.

## 8. Modification workflows and state changes

### 8.1 Status models

```mermaid
stateDiagram-v2
    [*] --> Pending: create request / assign field work
    Pending --> Approved: approve, or staff confirms assignment
    Pending --> Rejected: reject with comment
    Approved --> [*]
    Rejected --> [*]
    note right of Pending: Cancellation/withdrawal not exposed in MVP
```

| Entity | Field / values | Who changes | Persistence side effects |
| --- | --- | --- | --- |
| `permission_requests` | `status`: `pending` → `approved` or `rejected`; `reviewed_by`, `reviewed_at`, `review_comment` | Authorized approver in scope, not requester | Status, reviewer, timestamp, comment; insert `request_approvals` (`action` approve/reject); notify requester; log activity |
| `field_work_requests` | `status`: `pending` → `approved` by assignee confirmation or manager approval; → `rejected` by manager | Assignee (confirm) or authorized manager (approve/reject) | Status, reviewer/timestamp/comment; insert `request_approvals`; notify assigner/assignee; log activity |
| `attendances` | `status` computed `present`/`late`; late/worked minutes; four session timestamps and IPs | Staff/office account via check-in/out | Insert on first check-in, then update same row for subsequent session events; log `attendance.check_in` / `attendance.check_out` |
| `users` | `is_active`, profile fields, password hash, `last_login_at` | Self for profile; managers in scope for staff/user accounts | Activity log; token revocation on logout; inactive accounts blocked |
| `company_ip_addresses` | `is_active`, address/CIDR/scope | Authorized manager (admin by default) | Activity log; soft delete |
| `roles` / `user_permissions` | Permission sync/grants | Authorized manager; role scope | Effective permissions computed on next request; activity log |
| `activity_logs` | Append-only rows | System events | No update/delete endpoint |
| `notifications` | `read_at` set | Recipient | Read/unread counters |

### 8.2 Transaction example — permission request decision

1. Authorize `approve_permission_requests`; load request; policy checks not requester, pending, and scope (`admin` all, `department` same `department_id`, `office` same `office_id`).
2. In a DB transaction: update `permission_requests.status`, `reviewed_by`, `reviewed_at`, `review_comment`; insert `request_approvals` row.
3. After commit: write notification to the requester and activity log entry.
4. On any validation/authorization failure, return `403`/`409`/`422` without modifying rows.

## 9. Retrieval, scoping, and reporting

- **Scope predicates** are applied server-side from the authenticated user's `level`, `department_id`, and `office_id`:
  - Staff → `user_id = actor.id` for attendance history, permission requests, field work.
  - Office → `office_id = actor.office_id` for records; staff mutations restricted to the office.
  - Department → `department_id = actor.department_id`; office/staff mutations restricted to the department.
  - Admin → no organizational restriction.
- **Pagination** — list endpoints return paginated results in `data` with pagination details in `meta` (`per_page` clamped, default 15/20, max 100).
- **Eager loading** — controllers load required relations (`user`, `reviewer`, `department`, `office`, `photos`, `approvals`, roles/permissions) to avoid N+1 and shape API resources.
- **Report queries** — `ReportService` aggregates attendance rows, approved permission requests, and approved field work over a date range; working days exclude weekends; absent counts are derived per staff-day; breakdowns by department, office, and staff are computed in memory from scoped queries.
- **Evidence access** — retrieval of photo metadata is via the parent request resource; binary access goes through authorized stream endpoints after `view` policy checks.
- **Exports** — report data is rendered to PDF (dompdf) or Excel (maatwebsite/excel) server-side and streamed; export actions are logged.

## 10. Security, privacy, retention, and operations

- Passwords are hashed (bcrypt/Argon via Laravel defaults); API tokens are hashed at rest by Sanctum and revoked on logout.
- All queries touching scoped data are filtered by authenticated identity; authorization is enforced in middleware, policies, and controller checks before mutations.
- Database and private storage are not publicly exposed in Docker: only Nginx edge (`:8080`) and phpMyAdmin (`:8081`) are published; MySQL is exposed on host `:3307` for local administration and should be restricted/firewalled in production.
- Backups should cover both the `mysql-data` volume (logical `mysqldump` or physical backup) and the `backend-storage` volume so evidence and avatars match DB rows. Test restore procedures before go-live.
- Retention: keep attendance and approval histories as operational records; soft-deleted business entities remain recoverable in DB; activity logs are append-only. Define a retention/archival policy for evidence files and logs before production.
- Migrations are versioned and reversible where practical; they run automatically on backend startup via container entrypoint (`php artisan migrate --force`). Seeding is one-time when the database has no users so existing data (including user-created offices) is preserved.
