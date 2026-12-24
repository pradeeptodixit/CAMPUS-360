# CAMPUS360

## The Intelligent Digital University Ecosystem

**Tagline:** One Campus. One Intelligence. One Connected Future.

**An Original Project by Pradeepto Dixit**
Conceptualized, Designed & Engineered by **Pradeepto Dixit**

Copyright © 2026 Pradeepto Dixit. All rights reserved.

> *Note on attribution:* The copyright notice above serves as an authorship statement for this original FSD MERN Stack project and does not claim independent government registration or patent protection.

---

## Submission & Evaluation Links (FSD Assignment)

| Item | Link / Status |
| :--- | :--- |
| **GitHub Repository URL** | https://github.com/pradeeptodixit/CAMPUS-360 |
| **Live Deployment URL** | *PENDING USER DEPLOYMENT* (Vercel frontend + Render backend + MongoDB Atlas ready — see [documentation/DEPLOYMENT.md](./documentation/DEPLOYMENT.md)) |

> **Design policy:** In accordance with product specifications, the deployed public CAMPUS360 web interface intentionally omits GitHub links, repository buttons, Live Demo links, and Source Code sections so it operates strictly as a standalone software product. Those links are preserved here in `README.md` exclusively for FSD academic evaluation.

---

## Overview & Problem Statement

Modern universities run fragmented portals for academics, timetables, event registrations, helpdesk ticketing, campus notices, and student portfolios. **CAMPUS360** eliminates that fragmentation with an institution-independent digital operating ecosystem built on the genuine **MERN stack** (`MongoDB`, `Express.js`, `React.js`, `Node.js`) with TypeScript, Socket.IO real-time updates, deterministic intelligence engines, and role-based access control.

## Key Features — 17 Integrated Systems

1. **Intelligent Campus Command Centre** — Role-aware live dashboards (Student, Faculty, Department Admin, Admin, Super Admin) powered directly by MongoDB queries.
2. **Academic Intelligence Hub** — Course management, enrollment, course resources, assignment publishing, student submissions, grading, and feedback.
3. **Smart Timetable & Scheduling Engine** — Weekly schedule views, deterministic overlap detection (room, faculty, section), alternative slot suggestions, and unified deadline tracking.
4. **Campus Events & Experience Engine** — Event creation/proposals, administrative approval, atomic capacity-safe registration, waitlists, QR code attendance verification, feedback, and digital participation certificates.
5. **Student Success Radar** — Supportive, explainable engagement indicators strictly derived from permitted academic records (no punitive labels or automated academic decisions).
6. **Personalized Opportunity Intelligence** — Transparent rule-based event and project collaboration matching based on interests, skills, and department.
7. **Student Skill Passport** — Technical/soft skills and achievements with explicit verification tiers (`SELF_REPORTED`, `EVIDENCE_SUBMITTED`, `VERIFIED`, `REJECTED`), Campus Digital Identity, shareable privacy-controlled profile, and printable report.
8. **Collaborative Project Studio** — Project workspaces, task boards, progress calculation, milestones, team joining, private workspace isolation, and mentor requests.
9. **Campus Community & Knowledge Network** — Moderated Q&A, discussions, study groups, upvotes, verified answers, and content reporting.
10. **Smart Campus Helpdesk** — Priority-based SLA tracking (`OPEN` → `UNDER_REVIEW` → `ASSIGNED` → `IN_PROGRESS` → `RESOLVED` → `REOPENED` → `CLOSED`), comments, internal staff notes, and history.
11. **Campus Pulse Analytics** — Privacy-preserving MongoDB aggregation pipelines enforcing minimum cohort size thresholds.
12. **Digital Campus Wallet** — Non-financial participation and volunteer credit ledger with immutable entries and non-monetary perk redemptions.
13. **Smart Queue & Service Booking** — Queue tokens, live status updates, cancellations, and data-driven wait-time estimates.
14. **Campus Digital Twin** — Interactive Leaflet + OpenStreetMap campus view mapping buildings, rooms, active events, and open facility tickets (zero private student location tracking).
15. **Institutional Knowledge Hub** — Versioned policies/FAQs with a grounded assistant that cites official documents and refuses to fabricate unavailable policies.
16. **Campus Intelligence Engine** — Deterministic SLA scans, deadline aggregation, scheduling utilization summaries, and transparent recommendations.
17. **Accessibility & Inclusive Experience** — English & Hindi bilingual mode, high-contrast toggle, reduced motion toggle, text scaling, skip links, semantic HTML, and keyboard focus indicators.

### Additional Differentiators
- Public **Certificate Verification Network** (`/verify`)
- Privacy-controlled **Public Profile** (`/profile/:institutionalId`)
- **Global Permission-Aware Search**
- **Emergency Information Centre** with acknowledgment tracking
- **Campus Feedback & Improvement Lab** with duplicate-vote protection
- **Privacy Control Centre** with JSON personal data export & deactivation request

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS 4, React Router 7, TanStack Query, Recharts, Leaflet / OpenStreetMap, Socket.IO Client, Lucide React
- **Backend:** Node.js, Express.js, TypeScript, REST API (`/api/v1`), Socket.IO, Zod, JWT, bcryptjs, Helmet, express-mongo-sanitize, express-rate-limit, Swagger/OpenAPI
- **Database:** MongoDB Atlas / Mongoose 8 (with `mongodb-memory-server` automatic dev/test fallback when `MONGODB_URI` is unset)
- **Testing:** Vitest, Supertest, React Testing Library, jsdom, ESLint, TypeScript (`tsc`)

---

## Architecture Diagram

```mermaid
flowchart LR
  User["Browser (React + TS + Vite)"] -->|HTTPS REST /api/v1| API["Express.js API (Node.js + TS)"]
  User -->|Authenticated WebSocket| IO["Socket.IO Server"]
  API --> Auth["JWT + 5-Tier RBAC + Institution Isolation"]
  Auth --> Services["Deterministic Intelligence & Audit Services"]
  Services --> Mongo[("MongoDB Atlas / Mongoose")]
  API --> Swagger["OpenAPI Docs (/api/docs)"]
  IO --> Mongo
```

---

## Folder Structure

```text
campus360/
├── client/                 # React + TypeScript + Vite frontend
│   ├── src/components/     # Design system UI, AppShell, PublicLayout, Brand
│   ├── src/context/        # Auth, Socket, Accessibility, Toast providers
│   ├── src/i18n/           # English & Hindi translations
│   ├── src/pages/          # Public, Auth, and 17 authenticated module views
│   └── src/services/       # API client wrapper
├── server/                 # Node.js + Express + TypeScript backend
│   ├── src/config/         # Env validation, MongoDB connect, Swagger OpenAPI
│   ├── src/controllers/    # Domain controllers
│   ├── src/middleware/     # Auth, RBAC, Zod validation, rate limiting, errors
│   ├── src/models/         # 24+ institution-scoped Mongoose schemas
│   ├── src/routes/         # Versioned /api/v1 router
│   ├── src/services/       # Socket.IO, Audit, Notifications, Intelligence, Seeder
│   ├── src/tests/          # Vitest + Supertest integration suite
│   └── src/validators/     # Zod request schemas
├── documentation/          # Architecture, DB schema, API, Security, Deployment, Testing docs
├── tests/                  # Public-link restriction audit script
├── .env.example
└── render.yaml
```

---

## User Roles

| Role | Access Scope |
| :--- | :--- |
| `STUDENT` | Personal dashboard, enrolled courses, submissions, events, QR check-in, Radar, Skill Passport, Projects, Community, own Helpdesk tickets, Wallet, Queue, Knowledge Hub |
| `FACULTY` | Course creation, assignments, grading, resources, scheduling, event creation, skill verification queue, department announcements |
| `DEPARTMENT_ADMIN` | All faculty capabilities + event approvals, feedback review, moderation, institutional insights |
| `ADMIN` | Institution-wide operations, departments, user access status, emergency notices, audit logs |
| `SUPER_ADMIN` | Full institutional governance and configuration |

### Evaluation Demo Credentials (Only Active When `AUTO_SEED_DEMO=true`)

> **Security notice:** `AUTO_SEED_DEMO` and `ENABLE_DEMO_LOGIN_HELPER` both default to `false` in production. Real production administrator passwords are never embedded in frontend code.

| Role | Email | Password |
| :--- | :--- | :--- |
| Student | `student@campus360.edu` | `DEMO_ACCOUNT_PASSWORD` (default dev: `Campus360@Demo2026`) |
| Faculty | `faculty@campus360.edu` | `DEMO_ACCOUNT_PASSWORD` (default dev: `Campus360@Demo2026`) |
| Department Admin | `hod.cse@campus360.edu` | `DEMO_ACCOUNT_PASSWORD` (default dev: `Campus360@Demo2026`) |
| Campus Admin | `campusadmin@campus360.edu` | `DEMO_ACCOUNT_PASSWORD` (default dev: `Campus360@Demo2026`) |
| Super Admin | `BOOTSTRAP_ADMIN_EMAIL` (default: `admin@campus360.edu`) | Configured via `BOOTSTRAP_ADMIN_PASSWORD` env var (never hardcoded in frontend) |

---

## Local Setup & Development

1. Copy environment template:
   ```bash
   cp .env.example server/.env
   ```
   (Leaving `MONGODB_URI` unset in `development` launches an isolated in-memory MongoDB instance with demo data automatically.)
2. Install dependencies:
   ```bash
   npm run install:all
   ```
3. Run development servers (Backend on `:5000`, Frontend on `:5173`):
   ```bash
   npm run dev
   ```
4. API Documentation: `http://localhost:5000/api/docs`

---

## Testing & Verification Commands

```bash
npm run typecheck           # TypeScript strict checks (server + client)
npm run build               # Production compilation (server + client)
npm run test                # Vitest backend integration + client unit tests
npm run audit:public-links  # Verifies zero GitHub/Live Demo links inside client UI
```

See [documentation/TESTING_REPORT.md](./documentation/TESTING_REPORT.md) for actual test execution results.

---

## Documentation Index

- [Architecture Overview](./documentation/ARCHITECTURE.md)
- [Database Schema](./documentation/DATABASE_SCHEMA.md)
- [API Documentation](./documentation/API_DOCUMENTATION.md)
- [Security & Privacy](./documentation/SECURITY.md)
- [Deployment Guide](./documentation/DEPLOYMENT.md)
- [Testing Report](./documentation/TESTING_REPORT.md)
- [Development Roadmap](./documentation/DEVELOPMENT_ROADMAP.md)
