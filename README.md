# Rodic RFI Workflow

A full-stack application for road-construction RFIs and layer-wise progress monitoring. Actual progress will be derived only from engineer-approved chainage ranges.

## Current implementation status

**Phases 1, 2, and 3 are implemented.** The repository currently contains:

- React and Vite frontend served by Nginx
- Node.js and Express backend
- MongoDB 9 single-node replica set with automatic initialization
- Persistent MongoDB Docker volume
- Backend liveness and database/replica-set readiness endpoints
- Centralized API error responses
- Integer-metre chainage parsing, formatting, and range validation
- Range merging, gap and overlap detection, and duplicate-safe length calculation
- Mongoose models for users, packages, layers, RFIs, monthly plans, and audit logs
- Schema validation, relationships, unique constraints, and workflow indexes
- Transactional empty-database seeding and a guarded development reset command
- Jest model/chainage/range unit tests and MongoDB/Supertest integration tests
- Docker Compose startup and frontend-to-backend proxying

### Not implemented yet

Authentication, RFI workflows, approvals, progress dashboards, and audit-log APIs belong to later phases. **Variant A (per-stretch curing time) is confirmed and scheduled for Phase 9.** Optional historical progress, weekly PDF export, and strip-view PNG export are not currently implemented.

The requirement-to-phase and test mapping is in [docs/requirements.md](docs/requirements.md).

## Architecture

```text
Browser → Nginx/React → Express API → MongoDB replica set
```

Nginx proxies `/api` requests to the backend, so the browser uses one origin. The backend starts only after MongoDB has elected a replica-set primary. MongoDB data survives container restarts in the `mongo_data` volume.

## Prerequisites

- Docker with Docker Compose
- No local Node.js or MongoDB installation is required to run the application

## Start the application

From the repository root:

```bash
docker compose up
```

Compose builds missing images automatically. To force a rebuild after dependency or Dockerfile changes:

```bash
docker compose up --build
```

Open:

- Frontend: http://localhost:5173
- API liveness: http://localhost:5000/api/health
- API readiness: http://localhost:5000/api/health/ready

Readiness returns HTTP 200 only when MongoDB is connected and its replica set has a writable primary.

## Stop and view logs

```bash
# Stop containers while preserving MongoDB data
docker compose down

# Follow logs
docker compose logs -f

# View one service
docker compose logs -f backend mongo mongo-init
```

Do not use `docker compose down -v` unless you intentionally want to delete the development database volume.

## Run tests

Run the backend tests inside Docker:

```bash
docker compose --profile test run --rm backend-test
```

The Docker command runs unit tests and MongoDB integration tests against the isolated `rodic_test` database. For local unit tests and frontend development with Node.js 22 or later:

```bash
cd server
npm ci
npm test

cd ../client
npm ci
npm run build
```

## Configuration

Copy [.env.example](.env.example) to `.env` only for local backend development. Docker Compose supplies its own container-safe MongoDB URI and works without a `.env` file. Never commit `.env` files or real secrets.

## Demo data and credentials

When the application database is empty, startup seeds one 20 km package, six layers, five users, 11 RFIs covering every status, a partial-approval revision, 18 monthly plans, and curing durations. The GSB approvals are `10+000–10+500` and `10+700–11+000`. Existing application data is never overwritten by automatic seeding.

All demo accounts use the development-only password `RodicDemo@123`:

| Role | Email |
|---|---|
| Admin | `admin@rodic.demo` |
| Contractor | `contractor@rodic.demo` |
| Engineer 1 | `engineer1@rodic.demo` |
| Engineer 2 | `engineer2@rodic.demo` |
| Project Manager | `pm@rodic.demo` |

Passwords are stored as bcrypt hashes. These credentials are only for the local demonstration and must never be reused in production.

## Development database reset

Reset and reseed intentionally with:

```bash
docker compose run --rm -e ALLOW_DB_RESET=true backend npm run db:reset
```

Without `ALLOW_DB_RESET=true`, the command refuses to modify data. To seed manually without resetting:

```bash
docker compose run --rm backend npm run db:seed
```

`docker compose down -v` also deletes the MongoDB volume; use it only when permanent development-data deletion is intended.

## GitHub

Remote repository: https://github.com/Aayush5154/Rodic
