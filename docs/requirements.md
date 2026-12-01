# Requirement traceability

The original assignment PDF is the primary source of truth. The attached implementation brief supplements it with the MERN stack, Tailwind, Recharts, Jest/Supertest, seed users, and implementation phases. Variant A is confirmed by the user.

| Requirement | Implementation phase | Acceptance test or verification |
|---|---:|---|
| React/Node/MongoDB project structure | 1 | Frontend production build and backend startup |
| One-command Docker startup | 1, 13 | Fresh `docker compose up` without a local `.env` |
| MongoDB single-node replica set | 1 | Initialization logs, primary readiness, transaction smoke check |
| Persistent database volume | 1 | Restart without removing the volume and confirm the replica set remains initialized |
| Backend waits for MongoDB | 1 | Compose dependency conditions and readiness endpoint |
| Health-check API | 1 | Jest/Supertest liveness test and live readiness request |
| Environment configuration | 1 | Fresh startup without machine-specific values; `.env.example` review |
| Chainage parse, format, ranges, gaps, overlaps | 2 | Unit tests for integer metres, invalid ranges, adjacency, boundaries, gaps, and overlaps |
| Models, relationships, indexes | 3 | Schema validation, unique constraints, index checks |
| Seed users, package, six layers, RFIs, plans, GSB approvals | 3 | Empty-database seed, idempotent restart, panel seed verification |
| Explicit development reset/reseed | 3 | Reset command restores known demo data only when intentionally invoked |
| Four roles and package assignments | 3–4 | Role/package permission integration tests |
| Secure login/logout and protected routes | 4, 11 | Password hashing, JWT authentication, logout, protected API and route tests |
| Backend validation and centralized errors | 1–12 | Consistent error response tests and invalid-input tests at every boundary |
| Server-side RFI state machine | 5 | Valid transition matrix and rejection of every invalid transition |
| Transition actors and timestamps | 5 | Assertions after creation, submission, scheduling, inspection, and decisions |
| Lower-layer approval over complete ranges | 6 | Exact `10+500 to 10+700` panel failure plus multiple-gap tests |
| Adjacent and overlapping approved ranges | 2, 6, 10 | No false gaps and no duplicate progress length |
| Open/approved RFI overlap prevention | 6 | Partial overlap, containment, adjacency, terminal-state, and concurrent-create tests |
| Partial approval with rejected-range revision | 7 | Exact 500 m request, 300 m approval, 200 m revision integration test |
| Backend revision numbering and relationships | 7 | R1/R2 generation and unique root/revision tests |
| Transactions for multi-document changes | 7–9 | Failure injection proves decisions, revisions, curing checks, and audits roll back together |
| Optimistic concurrency for engineers | 8 | Simultaneous approvals produce one success, one HTTP 409, and one approval audit |
| Append-only audit trail | 8 | Required fields, transactional creation, and no update/delete endpoints |
| Variant A: configurable curing durations | 9 | Admin configuration validation and persistence tests |
| Variant A: per-stretch eligibility | 9 | Before/after expiry, different approval times, mixed eligibility, and configuration-change tests |
| Approved-only layer and package progress | 10 | Submitted/scheduled/inspected/rejected lengths excluded; overlaps counted once |
| Monthly planned and actual progress | 10, 12 | Plan import, monthly actual, cumulative, and difference calculations |
| Days behind per layer | 12 | Ahead, behind, caught-up, interpolation, and no-plan tests |
| Stuck stretches and delayed inspections | 12 | 30-day and 48-hour boundaries and next-layer exclusion tests |
| Authentication and role-specific frontend pages | 11 | Browser checks for Admin, Contractor, Engineer, and Project Manager |
| RFI creation, inspection, revisions, and remarks UI | 11 | Main browser workflows plus validation and API failure states |
| Chainage strip with clickable stretches | 12 | Four statuses, responsive layout, and RFI-list interaction |
| Planned-versus-actual Recharts dashboard | 12 | Monthly/cumulative series rendered from API data |
| Loading, empty, error, and responsive UI states | 11–12 | Browser verification at desktop and mobile sizes |
| Exact three-part panel scenario | 6–8, 13 | Automated missing-gap, partial-progress, and concurrent-approval integration tests |
| Fresh end-to-end workflow | 13 | Contractor creates/submits; Engineer schedules/inspects/decides; PM sees approved progress |
| README, API docs, assumptions, demo, presentation | 13 | Documentation review, 3–5 minute demo script, and 10–12 slide presentation |
| Historical progress, weekly PDF, strip PNG | Optional | Excluded unless separately scheduled; never represented as completed by default |

## Curing configuration policy for Phase 9

Curing eligibility will use each approved stretch's actual approval timestamp and the curing duration configured for the lower layer. A configuration change will apply immediately to all approvals, including existing ones; eligibility is recalculated as `approvedAt + current configured duration`. This policy is deterministic and avoids storing stale eligibility timestamps. Automated tests will cover changes in both directions.
