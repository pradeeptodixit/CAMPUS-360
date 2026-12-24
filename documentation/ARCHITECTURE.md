# CAMPUS360 — Architecture Specification

**Creator:** Pradeepto Dixit

## Architectural Style
CAMPUS360 follows a modular, layered MERN monorepo separating the React SPA client (`client/`) from the versioned Express.js + Socket.IO API server (`server/`), connected to MongoDB via Mongoose.

## Backend Layers
1. **Configuration (`config/`)** — Zod-validated environment settings, MongoDB connection lifecycle (Atlas URI in production, automatic `mongodb-memory-server` fallback in dev/test), OpenAPI 3.0 spec.
2. **Middleware (`middleware/`)** — JWT authentication, five-tier RBAC authorization, Zod request validation, IP rate limiting, Helmet security headers, `express-mongo-sanitize`, prototype-pollution key stripping, centralized error handling.
3. **Models (`models/`)** — Institution-scoped Mongoose schemas enforcing unique compound indexes, text indexes for global search, validation rules, and timestamps.
4. **Services (`services/`)** — Deterministic intelligence (conflict detection, Student Success Radar, opportunity matching, SLA insights, queue ETA), authenticated Socket.IO rooms, immutable audit trail, notifications, demo seeding.
5. **Controllers & Routes (`controllers/`, `routes/`)** — Versioned REST endpoints under `/api/v1/*`.

## Multi-Tenancy & Isolation
Every core record stores `institutionId`. Authenticated queries derive `institutionId`, `userId`, and `role` exclusively from the verified JWT and active MongoDB user document — never from untrusted client request fields.

## Real-Time Architecture
Socket.IO performs JWT verification during the handshake and assigns sockets to authorized rooms (`user:<id>`, `institution:<id>`, `department:<id>`, `admin:<id>`). Joining `project:<id>` or `ticket:<id>` verifies resource membership/role before subscribing.
