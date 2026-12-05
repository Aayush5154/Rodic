# Rodic RFI Workflow

A full-stack MERN application for road-construction Request for Inspection (RFI) workflows and layer-wise progress monitoring. Approved chainage is the only source of progress; it is enforced on the server, split into revisions when approval is partial, and surfaced through one role-aware dashboard.

## At a glance

| Area | Detail |
|---|---|
| Frontend | React 19, Vite, React Router, Tailwind CSS, Recharts, Three.js |
| Backend | Node.js 22, Express 5, Zod, JWT, bcrypt |
| Database | MongoDB 9 single-node replica set with transactions |
| Runtime | Docker Compose locally; Render (API) + Vercel (SPA) when deployed |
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
- Admin pages for packages, layer order and curing configuration, users, and the audit log.
- Loading, empty, error, and responsive states across the UI.
- Docker health checks, MongoDB replica-set initialization, and a seeded demo dataset.

## Architecture

```text
Browser -> Nginx/React SPA -> Express API -> MongoDB replica set
```

Locally, Docker Compose runs Nginx serving the production React build and proxying `/api` to the backend on one origin. When deployed, Vercel hosts the SPA and calls the Express API on Render cross-origin, so the backend allows the origins listed in `CORS_ORIGINS`. The backend waits for MongoDB and for the replica set to have a writable primary before starting. MongoDB data is stored in the `mongo_data` volume and survives container restarts.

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

An Admin can also change a layer's position in the construction order. Positions are 1-6 and changing one to a position another layer already holds swaps the two layers, so the sequence never has gaps or duplicates. The swap is audited (`LAYER_ORDER_CHANGED`), and the lower-layer and curing rules use the new order from the next request onwards.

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
- Layer order and curing hours exist once per package/layer and are editable by Admin.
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
| Packages/layers | `GET/POST /api/packages`, `GET/PATCH /api/packages/:id`, `GET /api/packages/:id/layers`, `PATCH /api/packages/:id/layers/:layerId` (Admin: `order`, `curingHours`) |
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

GitHub Actions runs the Compose validation, backend test suite, and production image builds on pushes to `main` and on pull requests. See `.github/workflows/ci.yml`.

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

The app runs as two services connected to this repository:

| Part | Host | Root directory | Build | Start |
|---|---|---|---|---|
| API | Render free web service (`render.yaml`) | `server` | `npm ci` | `npm start` |
| SPA | Vercel static build | `client` | Vite preset (`npm run build`) | served by Vercel |

The current deployment is live at https://rodic4.vercel.app (SPA) and https://rfi-r1ks.onrender.com (API). The browser calls the API cross-origin with a Bearer token. `CORS_ORIGINS` on Render lists the frontend origins allowed to call it.

### 1. MongoDB Atlas

Render does not host MongoDB and the app needs a replica set for transactions.

1. Create a free **M0** cluster at MongoDB Atlas.
2. Add a database user and allow access from `0.0.0.0/0` (Render IPs are dynamic).
3. Copy the connection string, keeping a database name, for example
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/rodic?retryWrites=true&w=majority`.

### 2. Backend on Render

1. In Render choose **New → Blueprint**, connect this repository and apply `render.yaml`.
   The blueprint creates one free Node web service rooted at `server/`.
2. Set `MONGO_URI` to the Atlas connection string when prompted (or later under **Environment**).
3. Set `CORS_ORIGINS` to the Vercel URL(s) once the frontend is deployed, for example
   `https://rodic4.vercel.app,https://*.vercel.app`.
   Leaving it unset allows any origin, which is acceptable for a Bearer-token demo but is open to any site.
4. Deploy. The health check is `/api/health/ready`; the first boot seeds the demo dataset while `SEED_DEMO_DATA=true`.
5. Note the service URL (`https://<service>.onrender.com`) for the frontend.

Render environment variables used by the backend:

| Variable | Set by | Purpose |
|---|---|---|
| `MONGO_URI` | you | Atlas connection string |
| `CORS_ORIGINS` | you | Comma-separated allowed browser origins; `*.example.com` matches a host suffix |
| `JWT_SECRET` | blueprint (`generateValue`) | Token signing key |
| `JWT_EXPIRES_IN` | blueprint | Access-token lifetime |
| `SEED_DEMO_DATA` / `SEED_DEMO_PASSWORD` | blueprint | Demo dataset and demo account password |
| `LOGIN_RATE_LIMIT_MAX` | blueprint | Login attempts per 15-minute window |
| `ALLOW_DB_RESET` | blueprint | Keep `false` in production |
| `STUCK_LOWER_LAYER_DAYS`, `INSPECTION_WAIT_HOURS` | optional | Stuck-work thresholds |

Free-plan behaviour to expect:

- The instance sleeps after about 15 minutes of inactivity, so the first request after a pause takes roughly 30–60 seconds.
- 512 MB RAM and no persistent disk: all data lives in Atlas and the container filesystem is disposable.

### 3. Frontend on Vercel

1. In Vercel choose **Add New → Project** and import this repository.
2. Set **Root Directory** to `client` and keep the framework preset **Vite** (install `npm install`, build `npm run build`, output `dist`). Do not add a custom build command: a root-level `npm --prefix client ci` fails once the root directory is already `client`.
3. The API origin is committed in `client/.env.production` as
   `VITE_API_BASE_URL=https://rfi-r1ks.onrender.com` (origin only, no `/api`, no trailing slash), so no Vercel environment variable is needed. Add one only to point the build at a different API, and set it for both Production and Preview.
4. `client/vercel.json` (plus the root `vercel.json` fallback) supplies the SPA rewrite, so deep links such as `/login` serve `index.html` instead of a 404.
5. Deploy, then copy the Vercel domain into `CORS_ORIGINS` on Render and let the service restart.
6. Open the Vercel URL and sign in with a demo account (`RodicDemo@123`).

`VITE_API_BASE_URL` is read at build time: change it and redeploy for it to take effect. Locally it stays unset, so Vite proxies `/api` to `http://localhost:5000`.

Keep `SEED_DEMO_DATA=true` for a public demo. Setting it to `false` on a fresh database leaves no account able to sign in, because user creation itself requires an Admin token — seed or create the first Admin before disabling it.

### Local production-shaped stack (optional)

Docker Compose still runs the whole stack on one origin (Nginx serves the SPA and proxies `/api`), which needs no `VITE_API_BASE_URL`:

```bash
docker compose up --build
```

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
|-- render.yaml             Render blueprint for the API service
|-- vercel.json             Vercel SPA rewrite fallback
|-- client/vercel.json      Vercel SPA rewrite for the client root
|-- .env.example            Documented backend environment variables
`-- README.md
```

## Presentation and demo

The Assignment 4 deck is at:

```text
docs/presentation/Rodic_RFI_Workflow_Assignment4_final_Aayush_Vijay.pptx
```

`docs/presentation/Rodic_Project_Presentation.pptx` is the longer project deck, and the screenshots it uses are in `docs/presentation/screenshots/`. Both decks are generated by the scripts in that folder.

The 3-5 minute demo recording is at:

https://drive.google.com/drive/folders/1MgXUP2LTdpcxEOmVL1x3RWrAg24dauck?usp=sharing

## Repository

https://github.com/Aayush5154/rodic4
