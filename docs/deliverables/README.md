# AttendanceHub — Required Deliverables / ឯកសារត្រូវប្រគល់

| # | Deliverable | File |
| --- | --- | --- |
| 1 | Business Requirements Document (BRD) — តម្រូវការអាជីវកម្ម | [`01-BRD.md`](01-BRD.md) |
| 2 | Process Workflow — លំហូរដំណើរការការងារ | [`02-PROCESS-WORKFLOWS.md`](02-PROCESS-WORKFLOWS.md) |
| 3 | User Workflow — លំហូរការប្រើប្រាស់របស់អ្នកប្រើប្រាស់ | [`03-USER-WORKFLOWS.md`](03-USER-WORKFLOWS.md) |
| 4 | Database Workflow & Data Structure — លំហូរទិន្នន័យ និងរចនាសម្ព័ន្ធទិន្នន័យ | [`04-DATABASE-WORKFLOW.md`](04-DATABASE-WORKFLOW.md) |
| 5 | High-level System Flow & Architecture — លំហូរ និងស្ថាបត្យកម្មប្រព័ន្ធ | [`05-SYSTEM-ARCHITECTURE.md`](05-SYSTEM-ARCHITECTURE.md) |

## Scope and baseline

- Product: **AttendanceHub** — attendance tracking and approval management system.
- Baseline date: **2026-12-18**.
- Baseline: current `main` branch (`6be7285` plus documentation updates).
- Source of truth for permissions and rules: Laravel routes, middleware, policies, request validation, and seeders in `backend/`.
- Diagram source files: `docs/diagrams/*.mmd`.

## Verification statement

All workflows were verified against the implemented system:

- Frontend route guards in `frontend/src/App.jsx` and `frontend/src/utils/permissions.js`.
- Backend permission middleware and policies in `backend/app/Http/Controllers` and `backend/app/Policies`.
- Request validation rules in `backend/app/Http/Requests`.
- Role defaults in `backend/database/seeders/RoleSeeder.php`.
- Mermaid syntax: all 35 diagrams in these deliverables and `docs/diagrams/*.mmd` were validated against the Kroki Mermaid renderer on 2026-12-18.

**Figma reconciliation:** no Figma file, link, or exported frame was present in the workspace during preparation. Each user-workflow document therefore includes a Figma reconciliation table with implemented screens, route guards, backend checks, and a placeholder for the Figma frame. Provide the Figma URL to complete the visual side-by-side comparison.

## Rendering diagrams

GitHub renders Mermaid code blocks automatically. To render locally:

```bash
npm install -g @mermaid-js/mermaid-cli
mmdc -i docs/diagrams/06-system-architecture.mmd -o architecture.svg
```
