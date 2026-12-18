# Process Workflow — លំហូរដំណើរការការងារ

| Item | Value |
| --- | --- |
| Product | AttendanceHub |
| Version | 1.0 |
| Date | 2026-12-18 |
| Scope | Attendance, permission/leave, field work, approvals, rejections and exceptions |

## សេចក្តីសង្ខេបជាភាសាខ្មែរ

ឯកសារនេះបង្ហាញលំហូរដំណើរការសំខាន់ៗរបស់ប្រព័ន្ធ៖ ការកត់ត្រាវត្តមាន ការស្នើសុំច្បាប់/ចេញការងារ ការងារក្រៅការិយាល័យ និងការអនុម័ត។ សម្រាប់វត្តមាន ប្រព័ន្ធផ្ទៀងផ្ទាត់ IP របស់ក្រុមហ៊ុន ឬការងារក្រៅការិយាល័យដែលបានអនុម័ត បន្ទាប់មកកត់ត្រាវគ្គព្រឹក/ល្ងាច គណនាការមកយឺត និងម៉ោងធ្វើការ។ សម្រាប់សំណើ និងការងារក្រៅការិយាល័យ អ្នកអនុម័តត្រូវស្ថិតក្នុងវិសាលភាពត្រឹមត្រូវ មិនអាចអនុម័តសំណើរបស់ខ្លួនឯង និងអាចអនុម័តបានតែសំណើដែលកំពុងរង់ចាំប៉ុណ្ណោះ។ ការលុបចោលសំណើ (cancellation) មិនទាន់មានក្នុង MVP ទេ ហើយត្រូវបានកំណត់ជាការអភិវឌ្ឍបន្ថែម។

## 1. Actors and responsibilities

| Activity | Staff | Office Head/Officer | Department Head | Super Admin | System |
| --- | --- | --- | --- | --- | --- |
| Check in / check out | R | R | — | — | A |
| Review own attendance | R | R | R | R | — |
| Review office/department attendance | — | R | R | R | — |
| Submit permission request | R | R | R | R | A |
| Approve permission request | — | R/A (office scope) | R/A (department scope) | R/A (all) | C |
| Assign field work | — | R/A (office scope) | R/A (department scope) | R/A (all) | C |
| Confirm field work | R/A (assignee) | — | — | — | C |
| Approve/reject field work | — | R/A (office scope) | R/A (department scope) | R/A (all) | C |
| Configure IP rules | — | — | — | R/A | C |
| View activity log | — | — | — | R/A | C |

**R** = responsible, **A** = accountable/authorized, **C** = system control.

## 2. Attendance process

### 2.1 Preconditions

- User is authenticated and active.
- User level is `staff` or `office`.
- User is assigned to an active office.
- The client IP matches an active company IP rule, **or** the user has an approved department-assigned field work for today.

### 2.2 Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Staff
    participant SPA as Web SPA
    participant API as Laravel API
    participant IP as IP Authorization
    participant DB as MySQL
    Staff->>SPA: Open Attendance
    SPA->>API: GET /api/attendance/status
    API->>DB: Load office schedule and today's record
    API->>IP: Match client IP against active rules
    IP-->>API: Rule matched or no match
    API-->>SPA: Schedule, sessions and authorization state
    alt Authorized IP or field-work exemption
        Staff->>SPA: Check in
        SPA->>API: POST /api/attendance/check-in
        API->>IP: Re-check authorization
        API->>DB: Save check-in, real IP and late minutes
        API-->>SPA: 201 attendance summary
    else Unauthorized
        API-->>SPA: 403 IP mismatch
        SPA-->>Staff: Unauthorized-network modal
    end
    Staff->>SPA: Check out
    SPA->>API: POST /api/attendance/check-out
    API->>IP: Re-check authorization
    API->>DB: Save check-out and worked minutes
    API-->>SPA: 200 attendance summary
```

### 2.3 Decision flow and exceptions

```mermaid
flowchart TD
    A([Open Attendance]) --> A1{"Staff or office level?"}
    A1 -- "No" --> A2["403: administrative accounts cannot capture attendance"]
    A1 -- "Yes" --> B{"Assigned to an active office?"}
    B -- "No" --> B1["422: contact administrator"]
    B -- "Yes" --> C{"IP rule matched<br/>or approved field work today?"}
    C -- "No" --> C1["403 + unauthorized modal<br/>activity log: attendance.ip_rejected"]
    C -- "Yes" --> D{"Session state"}
    D -- "No check-in" --> E["Check in session 1<br/>late vs morning start + grace"]
    D -- "Session 1 open" --> F["Check out session 1<br/>worked = now - check-in"]
    D -- "Session 1 done" --> G["Check in session 2<br/>late vs afternoon start + grace"]
    D -- "Session 2 open" --> H["Check out session 2<br/>worked = session 1 + session 2"]
    D -- "Both sessions complete" --> I["409: sessions complete"]
    E --> J["201 attendance summary"]
    F --> J
    G --> J
    H --> J
```

### 2.4 Exceptions

| Condition | Response | Side effect |
| --- | --- | --- |
| Department/admin account attempts check-in/out | `403` | No attendance change |
| No active office assignment | `422` | No attendance change |
| Client IP not authorized and no field-work exemption | `403` | `attendance.ip_rejected` activity log |
| First check-in duplicated | `409` | Existing record returned |
| Session 2 check-in before session 1 check-out | `409` | No change |
| Check-out before check-in | `422` | No change |
| Both sessions already complete | `409` | No change |
| Invalid or expired token | `401` | No change |
| Inactive account | `403` | No change |
| Database uniqueness conflict | `409` | Transaction rollback |

### 2.5 Late and worked-time calculation

- Session 1 start: `offices.morning_start_time` (legacy fallback `work_start_time`).
- Session 2 start: `offices.afternoon_start_time`.
- Allowed until: session start + `ATTENDANCE_GRACE_MINUTES` (default 10).
- Late minutes: `now - allowed_until` when positive; accumulated across sessions.
- Status: `late` if any session is late, otherwise `present`.
- Worked minutes: session 1 `check_out_at - check_in_at`; session 2 adds `check_out_at_2 - check_in_at_2`.
- Timezone: server-side `Asia/Manila`.

## 3. Permission request (leave) process

### 3.1 Flow

```mermaid
sequenceDiagram
    autonumber
    actor Staff
    participant SPA as Web SPA
    participant API as Laravel API
    participant DB as MySQL
    actor Approver as Office/Department Approver
    Staff->>SPA: Open Permission Requests
    SPA->>API: POST /api/permission-requests
    API->>API: Validate type, future date, time order and photos
    API->>DB: Save pending request and evidence
    API-->>Approver: In-app notification
    API-->>Staff: 201 pending request
    Approver->>SPA: Review reason and evidence
    alt Approve
        SPA->>API: PUT /api/permission-requests/{id}/approve
        API->>DB: status=approved, reviewer, timestamp, approval row
        API-->>Staff: Approved notification
    else Reject
        SPA->>API: PUT /api/permission-requests/{id}/reject
        API->>DB: status=rejected, comment, reviewer, timestamp
        API-->>Staff: Rejected notification
    end
```

### 3.2 Responsibility lanes

```mermaid
flowchart TD
    subgraph StaffLane["Staff"]
        S1([Open Permission Requests]) --> S2["Fill type, date, time range,<br/>reason and description"]
        S2 --> S3["Attach up to 3 photos<br/>JPG/PNG/WEBP, max 5 MB each"]
        S3 --> S4["Submit request"]
    end
    subgraph SystemLane["System"]
        S4 --> V1{"Valid fields and files?"}
        V1 -- "No" --> V2["422 validation error"]
        V1 -- "Yes" --> V3["Create pending request<br/>scope = department/office"]
        V3 --> V4["Notify approvers in scope"]
        V4 --> W1{"Approver decision"}
        W1 -- "Approve" --> W2["status=approved<br/>approval row + notify requester"]
        W1 -- "Reject" --> W3["status=rejected<br/>comment + notify requester"]
        W1 -- "No decision" --> W4["Remains pending<br/>visible in queue"]
    end
    subgraph ApproverLane["Office / Department Approver"]
        A1["Open request queue"] --> A2["Review reason and evidence"]
        A2 --> W1
    end
```

### 3.3 Approval scope

| Approver level | Can act on | Constraint |
| --- | --- | --- |
| Super Admin | Any request | Cannot approve own request |
| Department Head | Requests with the same `department_id` | Cannot approve own request |
| Office Head/Officer | Requests with the same `office_id` | Cannot approve own request |
| Staff | None | Can submit and view own requests |

### 3.4 Request types

`personal`, `sick`, `emergency`, `vacation`, `other`.

### 3.5 Exceptions

| Condition | Response |
| --- | --- |
| Missing/invalid type, date, time, reason | `422` validation error |
| `request_date` before today | `422` |
| `end_time` not after `start_time` | `422` |
| More than 3 photos or file > 5 MB or unsupported type | `422` |
| Requester attempts to approve own request | `403` |
| Approver outside department/office scope | `403` |
| Request is no longer pending | `409` |
| Cancellation requested | Not available in MVP (no endpoint); approver may reject |

## 4. Field work process

### 4.1 Assignment, confirmation and approval

```mermaid
sequenceDiagram
    autonumber
    actor Manager as Office/Department Manager
    participant SPA as Web SPA
    participant API as Laravel API
    participant DB as MySQL
    actor Staff
    Manager->>SPA: Assign field work
    SPA->>API: POST /api/field-work
    API->>API: Validate assignee, scope and assignment title
    API->>DB: Save pending assignment (assigned_by=manager)
    API-->>Staff: Notification to confirm
    alt Staff confirms
        Staff->>SPA: Confirm assignment
        SPA->>API: PUT /api/field-work/{id}/confirm
        API->>DB: status=approved, reviewer=staff
        API-->>Manager: Confirmation notification
    else Manager reviews
        Manager->>SPA: Approve or reject
        SPA->>API: PUT /api/field-work/{id}/approve|reject
        API->>DB: status=approved or rejected
        API-->>Staff: Decision notification
    end
    Note over Staff,API: Approved department assignment grants an attendance IP exemption on the work date.
```

### 4.2 Decision flow

```mermaid
flowchart TD
    M1([Manager opens Field Work]) --> M2["Select active staff in scope"]
    M2 --> M3["Select active assignment title<br/>from the staff member's department"]
    M3 --> M4["Enter destination, date,<br/>time range, description and photos"]
    M4 --> M5["Submit assignment"]
    M5 --> V1{"Assignee active staff and in scope?"}
    V1 -- "No" --> E1["403 or 422 error"]
    V1 -- "Yes" --> V2{"Assignment title active<br/>and same department?"}
    V2 -- "No" --> E2["422 error"]
    V2 -- "Yes" --> P1["Create pending assignment<br/>assigned_by = manager"]
    P1 --> N1["Notify assigned staff"]
    N1 --> D1{"Staff confirms?"}
    D1 -- "Yes" --> A1["status=approved<br/>department-manager-assigned work<br/>grants IP exemption on work date"]
    D1 -- "Not yet" --> D2{"Manager decision"}
    D2 -- "Approve" --> A1
    D2 -- "Reject" --> R1["status=rejected + comment"]
    A1 --> N2["Notify manager/staff<br/>write activity log"]
    R1 --> N2
```

### 4.3 Exceptions

| Condition | Response |
| --- | --- |
| Staff attempts to create field work | `403` |
| Assignee is not an active staff account | `422` |
| Assignee outside manager's department/office | `403` |
| Assignment title inactive or from another department | `422` |
| Non-assignee attempts confirmation | `403` |
| Assignment is not pending or has no assigner | `409` |
| Manager attempts to approve own field work | `403` |
| Assignment is no longer pending | `409` |
| Cancellation requested | Not available in MVP; manager may reject |

## 5. Status model, rejection and cancellation

```mermaid
stateDiagram-v2
    [*] --> Pending: Submit or assign
    Pending --> Approved: Approve / confirm
    Pending --> Rejected: Reject with comment
    Approved --> [*]
    Rejected --> [*]
    note right of Pending: Cancellation is not exposed in MVP
```

| Transition | Actor | Rules |
| --- | --- | --- |
| Pending → Approved (permission) | Office/Department/Admin approver in scope | Not requester; pending only |
| Pending → Rejected (permission) | Office/Department/Admin approver in scope | Not requester; comment recommended |
| Pending → Approved (field work) | Assigned staff confirms, or manager approves | Staff must be assignee; manager in scope |
| Pending → Rejected (field work) | Office/Department/Admin manager in scope | Pending only |
| Pending → Cancelled | Not implemented | Proposed post-MVP |

### 5.1 Cancellation gap and proposed design

The MVP has **no cancellation/withdrawal endpoint**. A requester cannot withdraw a pending permission request or field work; the record must be rejected by an authorized approver or corrected administratively.

Recommended post-MVP design:

- `PUT /api/permission-requests/{id}/cancel` — requester only, `pending` only, stores `cancelled_at`, `cancel_reason`, and an approval-history row.
- `PUT /api/field-work/{id}/cancel` — assigner or Super Admin, `pending` only.
- Add `cancelled` status to the state model, list filters, dashboards, and reports.
- Notify approvers and the assignee; write an activity log entry.
- Keep cancellation auditable and terminal.

## 6. Recommended service levels

| Process | Target | Escalation (recommended) |
| --- | --- | --- |
| Permission request review | Within 1 business day | Reminder after 1 day; escalate after 2 days |
| Field work confirmation | Before the work date | Reminder on the work date |
| Field work manager review | Within 1 business day | Reminder after 1 day |
| Attendance exception review | Within 1 business day | Notify department head after 2 days |
| Report export | On demand | None |

These service levels are operational recommendations and are **not automated** in the MVP.

## 7. Audit events produced by these workflows

- `auth.login`
- `attendance.check_in`, `attendance.check_out`, `attendance.ip_rejected`
- `permission_request.submitted`, `permission_request.approved`, `permission_request.rejected`
- `field_work.submitted`, `field_work.confirmed`, `field_work.approved`, `field_work.rejected`
- `report.exported`
- Organization, user, role, and company-IP changes
