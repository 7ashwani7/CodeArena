# CodeArena — Online Coding & Evaluation Platform

[![CI Pipeline](https://github.com/7ashwani7/CodeArena/actions/workflows/ci.yml/badge.svg)](https://github.com/7ashwani7/CodeArena/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Code Quality: Oxlint](https://img.shields.io/badge/Oxlint-0%20Errors%20%7C%200%20Warnings-emerald.svg)](package.json)

> **CodeArena** is a full-stack online judge and algorithmic coding practice platform built with **React 19**, **Vite 8**, **Node.js / Express 4**, **MongoDB / Mongoose 8**, **Monaco Editor**, and **Judge0 CE** containerized execution.

---

## Product Showcase

### 1. Developer Dashboard & Algorithmic Analytics
![Developer Dashboard](docs/screenshots/developer-dashboard.png)

### 2. High-Performance Coding Workspace
![Coding Workspace](docs/screenshots/code-workspace.png)

### 3. Problems Catalogue & Discovery Engine
![Problems Catalogue](docs/screenshots/problems-catalog.png)

### 4. Admin Content & Problem Lifecycle Portal
![Admin Management](docs/screenshots/admin-management.png)

---

## Core Capabilities

- **Split-Pane Coding Workspace:** Monaco Editor (`@monaco-editor/react`) supporting **JavaScript**, **Python**, **C++**, and **Java** starter templates, `localStorage` draft/custom-input persistence, font controls, code formatting, sample test cases, custom `stdin` runner (`POST /api/submissions/run`), and full evaluation (`POST /api/submissions`).
- **Automated Judging (`Judge0 CE`):** Supports `Accepted`, `Wrong Answer`, `Time Limit Exceeded`, `Memory Limit Exceeded`, `Runtime Error`, `Compilation Error`, and `Internal Error` verdicts with per-problem `timeLimitMs`/`memoryLimitMb` limits, `enable_network: false`, and diagnostic scrubbing.
- **User Dashboard, Profiles & Bookmarks:** Real MongoDB aggregations for difficulty breakdown, topic mastery, 90-day activity heatmap, streaks, paginated submission history, `/u/:username` shareable public profiles, profile editing, and bookmark filtering.
- **Administration Portal (`/admin`):** Platform overview metrics, problem authoring & test-case manager (`sample` vs `hidden`, sample preview, draft/published/archived states), user role governance (with self/last-admin guards), submission monitoring, and immutable `AuditLog` tracking.
- **Defense-in-Depth Security:** `bcryptjs` (12 rounds), `HttpOnly` `codearena_token` cookies backed by DB session revocation (`RefreshToken`), CSRF protection (`codearena_csrf` / `X-CSRF-Token` / CORS-preflighted AJAX header), NoSQL & prototype sanitization, strict request validators, hidden `judgeTestCases` exclusion, and rate limiters.

---

## Architecture & Technology Stack

| Layer | Technology | Implementation Highlights |
| --- | --- | --- |
| **Frontend** | React `19.2.8`, Vite `8.3.0`, React Router `7.3.0` | Route-level `React.lazy` splitting, modular CSS with dark/light design tokens, `Recharts` `3.10.1`, responsive `375px`–`1440px+` layout |
| **Code Editor** | Monaco Editor (`@monaco-editor/react` `4.7.0`) | Multi-language syntax support, `Ctrl/Cmd + Enter` submit shortcut, theme sync, fallback editor |
| **Backend API** | Node.js `>=20`, Express `4.21.2` (ESM) | Modular Controller–Service–Model architecture, `helmet`, multi-origin `cors`, gzip JSON compression, custom zero-dep validators |
| **Database** | MongoDB Atlas / Mongoose `8.13.0` | 7 collections (`User`, `Problem`, `Submission`, `ProblemProgress`, `Bookmark`, `RefreshToken`, `AuditLog`) with compound & TTL indexes |
| **Code Sandbox** | Judge0 CE (RapidAPI or self-hosted Docker) | Server-side-only execution with `base64_encoded=true` in production, bounded time/memory limits, `outputComparator` semantics |
| **Testing & Lint** | Vitest `3.0.7`, Supertest, Testing Library, Playwright `1.64.1`, Oxlint | 316 automated tests (`197` server + `100` client + `19` Chromium E2E) and `0` lint warnings/errors |

Language IDs (`javascript: 63`, `python: 71`, `cpp: 54`, `java: 62`) are configured in `JUDGE0_LANGUAGES` inside [judge0.service.js](server/src/services/judge0.service.js).

---

## Documentation Index

- **[API Reference](docs/API_DOCUMENTATION.md)** — Complete endpoint contracts, request/response schemas, query parameters, rate limits, and error codes
- **[Database Schema](docs/DATABASE_SCHEMA.md)** — Collections, Mongoose fields, enums, hooks, and indexes
- **[System Architecture](docs/ARCHITECTURE.md)** — Tier breakdown, middleware pipeline, auth/session model, and Judge0 execution design
- **[Security Audit](docs/SECURITY_AUDIT.md)** — Security control matrix and remediations verified across Phases 15–18
- **[Performance Audit](docs/PERFORMANCE_AUDIT.md)** — Bundle splitting, indexing, facet caching, and payload compression
- **[Test Report](docs/TEST_REPORT.md)** — Verified unit, integration, component, responsive, and Playwright E2E test results
- **[Deployment Guide](docs/DEPLOYMENT.md)** — Vercel, Render, MongoDB Atlas, and Judge0 CE production guide
- **[Final Project Report](docs/FINAL_PROJECT_REPORT.md)** — Complete Phase 18 architecture, verification, bug, and readiness report

---

## Local Installation & Quickstart

### Prerequisites
- **Node.js:** v20.x or v22+
- **npm:** v10+
- **MongoDB:** Local MongoDB daemon or MongoDB Atlas URI (in `NODE_ENV=development`, CodeArena falls back automatically to `mongodb-memory-server` and auto-seeds if no external DB is running)

### 1. Install Dependencies
```bash
git clone https://github.com/7ashwani7/CodeArena.git
cd CodeArena
npm install
```

### 2. Configure Environment Variables
Copy the environment templates:
- Server ([server/.env.example](server/.env.example)) -> `server/.env`
- Client ([client/.env.example](client/.env.example)) -> `client/.env`

Key server variables (`server/.env`):
```env
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/codearena
JWT_SECRET=replace_with_random_32_plus_char_secret
COOKIE_SECRET=replace_with_another_random_32_plus_char_secret
JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
JUDGE0_API_KEY=your_judge0_key_here
JUDGE0_API_HOST=judge0-ce.p.rapidapi.com
```

Key client variable (`client/.env` — **never put server secrets in `VITE_*` variables**):
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. Seed Problems & Create Admin
```bash
# Seed practice problems and development accounts (alex@codearena.dev / admin@codearena.dev)
npm run seed

# Securely create or promote an admin account (no hardcoded passwords in production)
npm run create-admin -- --email admin@yourdomain.com --username sysadmin --password "<StrongPassword>"
```

### 4. Run Development Servers
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend Health Check: `http://localhost:5000/api/health`

---

## Scripts & Verification Commands

```bash
npm run lint          # Oxlint across client (109 files) & server (56 files)
npm run build         # Production Vite bundle -> client/dist/
npm run test:server   # 13 Vitest suites (MongoMemoryServer + mocked Judge0 HTTP)
npm run test:client   # 10 Vitest + React Testing Library suites
npm run test:e2e      # 19 Playwright Chromium E2E tests (requires local test environment)
```

---

## License

This project is licensed under the [MIT License](LICENSE).
