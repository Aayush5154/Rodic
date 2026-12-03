# Rodic RFI Workflow

A full-stack MERN application for road-construction Request for Inspection (RFI) workflows and layer-wise progress monitoring. Approved chainage is the only source of progress; it is enforced on the server, split into revisions when approval is partial, and surfaced through one role-aware dashboard.

## At a glance

| Area | Detail |
|---|---|
| Frontend | React 19, Vite, React Router, Tailwind CSS, Recharts, Three.js |
| Backend | Node.js 22, Express 5, Zod, JWT, bcrypt |
| Database | MongoDB 9 single-node replica set with transactions |
| Runtime | Docker Compose: Nginx + Express + MongoDB |
| Testing | Jest + Supertest: 112 unit tests and 60 integration tests |
| Demo | `docker compose up --build` then open `http://localhost:5173` |

## Feature set

- Server-side RFI state machine: Draft -> Submitted -> Scheduled -> Inspected -> decision.
- Role-based access for Admin, Contractor, Engineer, and Project Manager.
- Package-scoped access checks on every protected read and write.
- Exploded 3D pavement layer model with per-chainage approval colours, hover detail, and layer selection.
- Lower-layer approval validation over complete chainage ranges.
- Variant A curing time: configurable hours on each layer, checked per approved stretch.
- Full approval, full rejection, and partial approval with automatic Draft revisions.
- Open/approved RFI overlap prevention with serialized submissions.
- Optimistic concurrency using `expectedVersion`; stale decisions return HTTP 409.
- Append-only audit trail for every workflow and configuration change.
- Approved-only layer and package progress, monthly planned-versus-actual charts, and days behind.
- Clickable chainage strip with approved, under-inspection, rejected, and not-started stretches.
- Stuck stretches (30-day rule) and delayed inspections (48-hour rule).
- Monthly plan editor for Project Managers and Admins.
- Admin pages for packages, curing configuration, users, and the audit log.
- Loading, empty, error, and responsive states across the UI.
- Docker health checks, MongoDB replica-set initialization, and a seeded demo dataset.

## Architecture

```text
Browser -> Nginx/React SPA -> Express API -> MongoDB replica set
```

Nginx serves the production React build and proxies `/api` to the backend, so the browser uses one origin and no CORS configuration is needed. The backend waits for MongoDB and for the replica set to have a writable primary before starting. MongoDB data is stored in the `mongo_data` volume and survives container restarts.

The backend is split into routes, controllers, services, validators, and models:

- **Routes** apply authentication, role guards, and validation.
- **Services** own the workflow rules, transactions, progress calculations, and audit writes.
- **Models** enforce schema-level constraints and indexes.
- **Validators** reject malformed input before it reaches a service.

Multi-document writes, such as a decision plus revisions plus audit entries, run inside one MongoDB transaction.

## Data model

| Collection | Key fields | Purpose |
|---|---|---|
| `User` | `name`, `email`, `role`, `assignedPackages[]`, `isActive` | Authentication and package scoping |
| `Package` | `code`, `name`, `lengthM` | A road package with a fixed chainage length |
| `LayerConfiguration` | `packageId`, `name`, `order`, `curingHours` | Ordered pavement layers and Variant A curing hours |
| `RFI` | `number`, `rootRfiId`, `parentRfiId`, `revision`, `package`, `layer`, `fromM`, `toM`, `status`, `version`, `approvedRanges[]`, `rejectedRanges[]` | Inspection request and revision history |
| `RfiLayerState` | `packageId`, `layerId`, `nextSequence` | Atomic per-layer RFI numbering |
| `MonthlyPlan` | `packageId`, `layerId`, `month`, `plannedM` | Planned metres by layer and month |
| `AuditLog` | `actor`, `action`, `entity`, `oldValue`, `newValue`, `timestamp` | Append-only change history |

Relationships:

- A package owns six ordered layers, its RFIs, its monthly plans, and its assigned users.
- An RFI references its package and layer, and self-references its root and parent RFI for revisions.
- Each package/layer pair has one layer state used to allocate the next RFI sequence.
- Monthly plans are unique per layer and month.
- Audit entries are never updated or deleted through the API.

## Workflow rules

### State machine

| From | Action | To | Allowed role |
|---|---|---|---|
| - | Create | Draft | Contractor |
| Draft | Submit | Submitted | Contractor |
| Submitted | Schedule | Scheduled | Engineer |
| Scheduled | Inspect | Inspected | Engineer |
| Inspected | Approve | Approved | Engineer |
| Inspected | Reject | Rejected | Engineer |
| Inspected | Partial approve | Partly Approved | Engineer |

A rejected RFI is corrected by raising a revision under the same base number, for example `PKG-1/GSB/0042/R1`. A partly approved RFI creates one Draft revision for each contiguous rejected stretch. Each revision keeps its own status, ranges, version, and audit history.

### Layer and curing checks

Before an RFI can be created, updated, or submitted, the lower layer must be approved over every metre requested. Failure returns HTTP 422 `LAYER_DEPENDENCY_FAILED` with the named missing stretches.

Variant A then checks the lower layer's configured curing time for each approved stretch:

```text
approvedAt + current curingHours <= now
```

If the approval exists but is still curing, the API returns `LAYER_CURING_IN_PROGRESS` with `lowerLayer`, `curingHours`, and `missingRanges`. A configuration change applies immediately to existing approvals. The checks run again on Draft update and submit, so a Draft cannot bypass curing.

### Progress

- Only `Approved` and `Partly Approved` RFIs contribute to actual progress.
- Rejected, Draft, Submitted, Scheduled, and Inspected RFIs never contribute.
- Approved ranges are merged, so a stretch is never counted twice.
- Monthly actual uses `approvedAt`; cumulative actual is the approved length at month end.
- Days behind start at the end of the earliest plan month whose cumulative target is still above approved length. Met or future targets report zero.
- Strip precedence is approved, then under inspection, then rejected, then not started. Draft RFIs appear as not started but remain clickable.
- Stuck stretches are lower-layer approvals older than 30 days without open or approved next-layer coverage.
- Delayed inspections are Submitted RFIs older than 48 hours.

## Stack rationale

- **MERN** keeps one language across the API and UI and matches the case-study brief.
- **MongoDB transactions** need a replica set; Compose starts one and waits for a writable primary.
- **React Router and Recharts** cover role-aware pages and cumulative progress charts without extra services.
- **React Three Fiber and Three.js** render the exploded pavement model; the 3D chunk is lazy-loaded so it does not delay the login screen.
- **Framer Motion, Lucide, and Inter** provide restrained transitions, consistent icons, and typography.
- **Jest and Supertest** test the rules at the API boundary, where they are enforced.
- **Docker Compose** provides a repeatable one-command demo with a seeded database.

## Assumptions and scope

- A package is 20 km long and has six ordered layers in the demo.
- Chainage is stored in integer metres; requested ranges must be valid, non-empty, and inside the package.
- One set of layer curing hours exists per package/layer and is editable by Admin.
- The current curing configuration applies to existing approvals; eligibility is recalculated rather than stored.
- Progress is based on approved ranges only; there is no manual progress entry.
- Demo seed dates are fixed to January 2026, so the dashboard intentionally shows a large days-behind value.
- The optional historical "as-on" progress, weekly PDF export, and strip PNG export are out of scope and are not represented as complete.
- There is no browser end-to-end test suite yet; the UI is verified by browser smoke tests.

## Roles and demo accounts

All demo accounts use the development-only password `RodicDemo@123`.

| Role | Email |
|---|---|
| Admin | `admin@rodic.demo` |
| Contractor | `contractor@rodic.demo` |
| Engineer 1 | `engineer1@rodic.demo` |
| Engineer 2 | `engineer2@rodic.demo` |
| Project Manager | `pm@rodic.demo` |

These credentials are for the local demonstration only. Passwords are stored as bcrypt hashes, never as plain text.

## Quick start

Prerequisites: Docker with Docker Compose. No local Node.js or MongoDB installation is required.

```bash
docker compose up --build
```

Open:

- Frontend: http://localhost:5173
- API liveness: http://localhost:5000/api/health
- API readiness: http://localhost:5000/api/health/ready

Readiness returns HTTP 200 only when MongoDB is connected and the replica set has a writable primary.

Stop the stack while preserving data:

```bash
docker compose down
```

Do not use `docker compose down -v` unless you intentionally want to delete the MongoDB volume.

## Configuration

Copy `.env.example` to `.env` only for local backend development. Docker Compose supplies its own container-safe MongoDB URI and works without a `.env` file.

| Variable | Default | Purpose |
|---|---|---|
| `JWT_SECRET` | Generated ephemeral secret | Token signing key. Set a long random value in any real deployment. |
| `JWT_EXPIRES_IN` | `12h` | Access-token lifetime. |
| `LOGIN_RATE_LIMIT_MAX` | `10` | Login attempts allowed per 15-minute window. |
| `SEED_DEMO_DATA` | `true` | Seed the demo dataset when the database is empty. |
| `SEED_DEMO_PASSWORD` | `RodicDemo@123` | Password for seeded demo users. |
| `ALLOW_DB_RESET` | `false` | Explicitly allow the destructive development reset. |
| `STUCK_LOWER_LAYER_DAYS` | `30` | Age threshold for stuck lower-layer approvals. |
| `INSPECTION_WAIT_HOURS` | `48` | Age threshold for delayed inspections. |
| `MONGO_URI` | Local replica-set URI | MongoDB connection string. Compose sets the container URI. |

Generate a production secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

When `JWT_SECRET` is omitted, the backend generates an ephemeral development secret, so tokens become invalid after a restart.

## API

Protected endpoints require `Authorization: Bearer <token>`. Login:

```bash
curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"contractor@rodic.demo","password":"RodicDemo@123"}'
```

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Users (Admin) | `GET/POST /api/users`, `GET/PATCH /api/users/:id`, `PUT /api/users/:id/packages` |
| Packages/layers | `GET/POST /api/packages`, `GET/PATCH /api/packages/:id`, `GET /api/packages/:id/layers`, `PATCH /api/packages/:id/layers/:layerId` |
| Monthly plans | `GET/PUT /api/packages/:id/plans` |
| RFIs | `GET/POST /api/rfis`, `GET/PATCH /api/rfis/:id`, `POST /api/rfis/:id/{submit,schedule,inspect,approve,reject,partial-approve}` |
| Revisions | `GET/POST /api/rfis/:id/revisions` |
| Progress | `GET /api/progress/packages/:id`, `GET /api/progress/packages/:id/{monthly,strip,stuck}` |
| Audit | `GET /api/rfis/:id/audit`, `GET /api/audit-logs` (Admin only) |

Responses use one envelope:

```json
{ "data": {}, "meta": {} }
```

Errors use:

```json
{ "error": { "code": "ERROR_CODE", "message": "Human-readable message", "details": {} } }
```

Workflow decisions accept `expectedVersion`. A stale version returns HTTP 409. Partial approval accepts `approvedRanges` and returns the updated RFI plus the Draft revisions created for each rejected stretch.

## Testing

Run the complete backend suite in Docker:

```bash
docker compose --profile test build backend-test
docker compose --profile test run --rm backend-test
```

The command runs unit tests and MongoDB/Supertest integration tests against the isolated `rodic_test` database. Rebuild the test image after changing tests or backend source so `run` does not reuse a stale image.

Current suite:

- **112 unit tests**
- **60 integration tests**
- **9 integration suites**
- **0 failures**

GitHub Actions runs the Compose validation, backend test suite, and production image builds on pushes to `main` and on pull requests. See `.github/workflows/ci.yml`. Images are published to GHCR by `.github/workflows/publish-images.yml`; see [Deployment](#deployment).

Run locally with Node.js 22 or later:

```bash
cd server
npm ci
npm test
npm run test:integration

cd ../client
npm ci
npm run build
```

Local integration tests need a running MongoDB replica set and default to `rodic_test`.

## Deployment

Two GitHub Actions workflows run on this repository:

| Workflow | Trigger | Purpose |
|---|---|---|
| `ci.yml` | Push to `main`, pull request | Compose validation, backend unit + integration tests, production image builds |
| `publish-images.yml` | Push to `main`, `v*` tag, manual | Builds and pushes the backend and frontend images to GitHub Container Registry |

Published images:

```text
ghcr.io/<owner>/<repo>-backend:latest   # and :sha-<commit>, :<tag>
ghcr.io/<owner>/<repo>-frontend:latest
```

`docker-compose.yml` already points at those image names, so a server can deploy without building:

```bash
docker compose pull
docker compose up -d
```

Deployment checklist:

1. Push to `main` and wait for both workflows to pass. If the repository (or GHCR package) is private, log the host in first with a read-only token: `docker login ghcr.io -u <username> --password-stdin`.
2. Create a `.env` next to `docker-compose.yml` with the production values from `.env.example`. At minimum set a long random `JWT_SECRET` and `SEED_DEMO_DATA=false`.
3. Keep the Compose ports bound to `127.0.0.1` and place the frontend behind a TLS-terminating reverse proxy, or change the bindings deliberately for your host.
4. Health checks: `curl http://localhost:5173/health` (Nginx), `curl http://localhost:5000/api/health/ready` (API + database).
5. Override the image names with `RODIC_BACKEND_IMAGE` and `RODIC_FRONTEND_IMAGE` when deploying a fork.

`docker compose up --build` still works locally and builds the same images from source.

### Deploy on Render (free plan)

`render.yaml` plus the root `Dockerfile` deploy the whole app as **one free Render web service**: the container builds the React app and Express serves both the API and the SPA from the same origin, so there is no CORS or second service to configure.

1. Create a free **MongoDB Atlas M0** cluster (Render does not host MongoDB). Add a database user, allow network access from anywhere (`0.0.0.0/0`, required because Render IPs are dynamic), and copy the connection string. Use a database name such as `rodic`:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/rodic?retryWrites=true&w=majority`
2. In Render choose **New → Blueprint**, connect this repository, and apply `render.yaml`.
3. Set `MONGO_URI` when Render prompts for it (or later under **Environment**). `JWT_SECRET` is generated automatically.
4. Deploy. The health check is `/api/health`; the first boot seeds the demo dataset while `SEED_DEMO_DATA=true`.
5. Open the service URL and sign in with a demo account (`RodicDemo@123`).

Free-plan behaviour to expect:

- The instance sleeps after about 15 minutes of inactivity, so the first request after a pause takes roughly 30–60 seconds.
- 512 MB RAM and no persistent disk: all data lives in Atlas, and the container filesystem is disposable.
- One free service is enough because Express serves the built SPA itself. `CLIENT_DIST` can override the asset directory; it defaults to `server/../public`.

Keep `SEED_DEMO_DATA=true` for a public demo. Setting it to `false` on a fresh database leaves no account able to sign in, because user creation itself requires an Admin token — seed or create the first Admin before disabling it.

## Security and production checklist

Implemented:

- bcrypt password hashing with 12 rounds.
- JWT authentication with expiring tokens.
- Login rate limiting.
- Role-based access control and package scoping.
- Zod validation at every API boundary.
- Helmet security headers and no `x-powered-by`.
- Centralized error responses that do not leak internals.
- Optimistic concurrency and append-only audit logs.
- Secrets kept out of source control via `.env` and `.gitignore`.

Before a real deployment:

- Set a strong `JWT_SECRET` and store it in a secret manager.
- Set `SEED_DEMO_DATA=false` and remove demo credentials.
- Put the stack behind TLS and a hardened reverse proxy.
- Enable MongoDB authentication, TLS, backups, and monitoring.
- Restrict exposed ports; the Compose defaults bind to localhost for local use.
- Add centralized logging and alerting for readiness failures.
- Consider httpOnly cookies instead of `localStorage` for token storage.
- Add a browser E2E suite for the four roles.
- Keep the lazy-loaded 3D vendor chunk on long-lived cache headers; it is not part of the initial login load.

## Project structure

```text
.
|-- client/                 React/Vite frontend and Nginx config
|-- server/                 Express API, services, models, validators, tests
|-- mongo/                  Replica-set initialization script
|-- docs/                   Requirements traceability and presentation
|-- docker-compose.yml      Local/production-shaped Compose stack
|-- .env.example            Documented environment variables
`-- README.md
```

## Presentation

The 12-slide Assignment 4 deck is at:

```text
docs/presentation/Rodic_RFI_Workflow_Assignment4.pptx
```

It is generated by `docs/presentation/build_deck.py` and includes speaker notes. The 3-5 minute demo recording is still a separate submission task.

## Repository

https://github.com/Aayush5154/rodic4
