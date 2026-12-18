# Mermaid Diagrams

Standalone `.mmd` files for the AttendanceHub system. Render them with [mermaid.live](https://mermaid.live), the Mermaid CLI, or any Mermaid-enabled Markdown viewer.

| File | Diagram |
| --- | --- |
| `01-user-flow-login.mmd` | Login, role routing and main workspace actions |
| `02-user-flow-attendance.mmd` | Attendance check-in / check-out with IP authorization |
| `03-user-flow-requests.mmd` | Permission request and field work approval flows |
| `04-use-case.mmd` | Actors and use cases per role |
| `05-er-diagram.mmd` | Conceptual ER diagram with cardinality |
| `06-system-architecture.mmd` | Docker containers, networking and storage |
| `07-database-diagram.mmd` | Physical table map with key columns and FKs |
| `08-user-flow-staff.mmd` | Staff journey: attendance with IP rules, requests, field-work confirmation |
| `09-user-flow-office.mmd` | Office Head/Officer journey: office staff, approvals, reports, own attendance |
| `10-user-flow-department.mmd` | Department Head journey: offices, office users, staff, roles, approvals and reports |
| `11-user-flow-roles-combined.mmd` | Combined Staff, Office and Department journeys in one diagram |
| `12-user-flow-super-admin.mmd` | Super Admin journey: organization, access, approvals, reports, audit and self-service |

Documentation deliverables that embed these and additional process, DFD, ERD and architecture diagrams: [`docs/deliverables/README.md`](../deliverables/README.md).

## Render with Mermaid CLI

```bash
npm install -g @mermaid-js/mermaid-cli
mmdc -i docs/diagrams/06-system-architecture.mmd -o architecture.svg
```

## Embed in Markdown

````markdown
```mermaid
flowchart TD
    A([Open app]) --> B[Sign in]
```
````
