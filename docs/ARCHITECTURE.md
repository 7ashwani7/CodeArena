# CodeArena — System Architecture & Design Specification

> **Status:** Active & Verified (Phase 18 Audit)  
> **Repository:** [7ashwani7/CodeArena](https://github.com/7ashwani7/CodeArena)

---

## 1. Architectural Principles

1. **Decoupled Three-Tier + External Sandbox Architecture:** A React 19 Single Page Application (`client/`) communicates over JSON REST APIs with a modular Express 4 API server (`server/`), persisted in MongoDB (Atlas in production), and isolated untrusted code execution via Judge0 CE.
2. **Zero Code Execution on Application Servers:** User-submitted code is never executed via Node `eval`, `vm`, or OS child processes inside Express; every run and submission dispatches over HTTPS/HTTP to Judge0 CE with `enable_network: false`.
3. **Defense-in-Depth Security:** Authentication uses `HttpOnly` JWT cookies backed by a database session revocation registry (`RefreshToken`), paired with CSRF origin/header/cookie protection, input sanitization (`$`, `.`, null bytes, prototype keys), strict request validators, and rate limiting.
4. **Zero Hidden Test-Case Leakage:** `Problem.judgeTestCases` is marked `select: false`, deleted in `toJSON`, omitted from public API queries/responses, and redacted from failure diagnostics when `isHidden` is true.
5. **Performance & Bundle Discipline:** Route-level `React.lazy` splitting, Vite/Rolldown vendor chunks, gzip JSON compression, explicit `Cache-Control` policies, facet TTL caching, and targeted MongoDB compound indexes.

---

## 2. High-Level System Architecture

```mermaid
graph TD
    Browser["Web Browser (Desktop 1440px / Mobile 375px)"]

    subgraph FrontendTier["Frontend Tier (Vercel / Vite SPA)"]
        Router["React Router v7 (AppRoutes, ProtectedRoute, AdminRoute)"]
        Pages["Home, Problems, Workspace (Monaco), Dashboard, Bookmarks, Profile/Public, Admin"]
        Contexts["ThemeContext, ToastContext, AuthContext"]
        ApiClient["Fetch Client (/api or VITE_API_BASE_URL, credentials: include)"]
    end

    subgraph APITier["Backend Tier (Render / Express 4 ESM)"]
        SecurityMW["Helmet, Multi-Origin CORS, RequestLogger, 100kb JSON Limit, CookieParser"]
        HardeningMW["NoSQL/Proto Sanitizer, Gzip + Cache-Control, CSRF Guard, Rate Limiters"]
        Routes["Health, Auth, Problem, Submission, User, Admin Routers"]
        Services["Auth, Problem, Submission, User, Admin, Health, Judge0 Services"]
    end

    subgraph DataTier["Persistence Tier (MongoDB Atlas / Mongoose 8)"]
        UsersColl[("users")]
        ProblemsColl[("problems")]
        SubmissionsColl[("submissions")]
        ProgressColl[("problemprogresses")]
        BookmarksColl[("bookmarks")]
        SessionsColl[("refreshtokens")]
        AuditColl[("auditlogs")]
    end

    subgraph SandboxTier["Execution Tier (Judge0 CE / RapidAPI / Self-Hosted)"]
        Judge0["Judge0 CE REST API (base64_encoded=true in prod, enable_network=false)"]
        Container["Isolated Sandbox (Docker + cgroups + seccomp)"]
    end

    Browser <-->|"HTTPS (SPA Rewrite /* -> /index.html)"| Router
    Router --> Pages
    Pages --> Contexts
    Pages --> ApiClient
    ApiClient -->|"Same-Origin /api Proxy or HTTPS CORS"| SecurityMW
    SecurityMW --> HardeningMW
    HardeningMW --> Routes
    Routes --> Services
    Services --> UsersColl
    Services --> ProblemsColl
    Services --> SubmissionsColl
    Services --> ProgressColl
    Services --> BookmarksColl
    Services --> SessionsColl
    Services --> AuditColl
    Services -->|"Wrapped Code + Bounded Limits"| Judge0
    Judge0 --> Container
```

---

## 3. Tier-by-Tier Architecture

### 3.1 Frontend Tier (`client/src/`)

- **Core Framework:** React `19.2.8` + Vite `8.3.0` + `react-router-dom` `7.3.0`.
- **Code Splitting & Vendor Chunking ([client/vite.config.js](../client/vite.config.js), [AppRoutes.jsx](../client/src/routes/AppRoutes.jsx)):**
  - `HomePage` renders eagerly; 9 secondary routes (`ProblemsPage`, `ProblemDetailPage`, `LoginPage`, `RegisterPage`, `DashboardPage`, `BookmarksPage`, `ProfilePage`, `AdminPage`, `NotFoundPage`) load via `React.lazy` + `<Suspense>`.
  - Rolldown manual chunks split `react-vendor`, `charts-vendor` (`recharts` + `d3-*`), `editor-vendor` (`@monaco-editor/react`), and `icons-vendor` (`lucide-react`).
- **Workspace & Editor:** `@monaco-editor/react` (`4.7.0`) supporting `javascript`, `python`, `cpp`, and `java`, persisted drafts & custom input in `localStorage`, theme switching, font scaling, code formatting fallback, and keyboard shortcuts (`Ctrl/Cmd + Enter`, `/` global search shortcut).
- **UI & Visualizations:** Modular CSS (`*.module.css`) powered by dark/light theme tokens in [variables.css](../client/src/styles/variables.css), accessible `Modal`/`ConfirmationDialog`/`Table`/`Tabs`/`Pagination` primitives, and `recharts` analytics charts.

### 3.2 Backend API Tier (`server/src/`)

- **Runtime:** Node.js (`>=20.x` / `22.x`, native ESM `"type": "module"`) running Express `4.21.2`.
- **Middleware Pipeline ([server/src/app.js](../server/src/app.js)):**
  1. `app.set('trust proxy', env.isProduction ? 1 : false)` & `app.disable('x-powered-by')`
  2. `helmet` (`crossOriginResourcePolicy: 'same-origin'`, `referrerPolicy: 'strict-origin-when-cross-origin'`, `frameguard: 'deny'`)
  3. `cors` validating request `Origin` against comma-separated `env.ALLOWED_ORIGINS` (`credentials: true`)
  4. `requestLogger` (redacting secrets/tokens in JSON logs)
  5. `express.json({ limit: '100kb' })` & `express.urlencoded({ extended: true, limit: '100kb' })`
  6. `cookieParser(env.COOKIE_SECRET)`
  7. `sanitizeRequestInputs` (`middleware/sanitize.js`: strips `$`-prefixed keys, `.` keys, `__proto__`/`constructor`/`prototype`, and `\0` across body/query/params)
  8. `gzipJsonCompression` & `apiCacheHeaders` (`middleware/performance.js`)
  9. `csrfProtection` (`middleware/csrf.js`)
  10. `apiRateLimiter` (`300` req / `15` min across `/api`), plus `authRateLimiter` (`30` / `15` min) and `submissionRateLimiter` (`20` / `1` min)
  11. Domain routers: `/api/health`, `/api/problems`, `/api/auth`, `/api/submissions`, `/api/users`, `/api/admin`
  12. `notFoundHandler` & centralized `errorHandler` (omitting stack traces outside development and masking unhandled 5xx messages / raw DB values in production)
- **Authentication & Sessions ([utils/token.js](../server/src/utils/token.js), [middleware/auth.js](../server/src/middleware/auth.js)):**
  - Single HMAC SHA-256 JWT (`HS256`, `JWT_EXPIRY = '7d'`) stored in `codearena_token` (`httpOnly: true`, `secure: env.isProduction`, `sameSite: env.isProduction ? 'none' : 'lax'`).
  - Each session generates a random token whose SHA-256 `sessionHash` is persisted in `RefreshToken` (`expiresAt` TTL index). Every protected request verifies JWT validity AND checks `RefreshToken.isRevoked === false`. Logout revokes the DB record (`isRevoked = true`) and clears `codearena_token` and `codearena_csrf`.

### 3.3 Persistence Tier (`server/src/models/`)

Seven Mongoose collections: `User`, `Problem`, `Submission`, `ProblemProgress`, `Bookmark`, `RefreshToken`, and `AuditLog`. See [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) for complete field definitions, validation rules, hooks, and indexes.

### 3.4 Code Execution Tier (`server/src/services/judge0.service.js`)

- **Language Registry (`JUDGE0_LANGUAGES`):** `javascript` (`63`), `python` (`71`), `cpp` (`54`), `java` (`62`).
- **Execution Pipeline:**
  1. Wraps user solution code with language-specific `stdin`/`stdout` harness ([codeDriver.js](../server/src/utils/codeDriver.js)).
  2. Encodes `source_code`, `stdin`, and `expected_output` using Base64 outside tests (`base64_encoded=true`) with `enable_network: false` and bounded `cpu_time_limit` (`0.25s–15s`, default `2.0s`), `memory_limit` (`16,000–512,000 KB`, default `128,000 KB`), and `wall_time_limit`.
  3. Sends synchronous request (`wait=true`) bounded by an `AbortController` timeout (`>= 10,000ms`), falling back to token polling (`pollSubmissionResult`) if queued/processing.
  4. Evaluates output semantics via [outputComparator.js](../server/src/utils/outputComparator.js) (CRLF normalization, whitespace trimming, JSON equality, float tolerance `1e-6`), strips host/box diagnostics via `sanitizeExecutionText`, and classifies verdicts (`Accepted`, `Wrong Answer`, `Time Limit Exceeded`, `Memory Limit Exceeded`, `Runtime Error`, `Compilation Error`, `Internal Error`).

---

## 4. Standard API Envelope

All endpoints conform to the response format in [apiResponse.js](../server/src/utils/apiResponse.js):

- **Success:** `{ "success": true, "data": ..., "message"?: "...", "meta"?: { ... } }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details"?: [...] } }` (`stack` only emitted when `NODE_ENV=development`).

See [API_DOCUMENTATION.md](API_DOCUMENTATION.md) for all endpoints and schemas.

---

## 5. Deployment Topology

- **Frontend:** Vercel (`vercel.json` / `client/vercel.json`) with `/api/:path*` backend proxy rewrite and `/(.*) -> /index.html` SPA rewrite.
- **Backend:** Render Web Service (`render.yaml`, `rootDir: server`, `healthCheckPath: /api/health`).
- **Database:** MongoDB Atlas (`mongodb+srv://...`).
- **Sandbox:** Judge0 CE via RapidAPI (`JUDGE0_API_HOST`) or authenticated self-hosted Docker CE (`X-Auth-Token`). See [DEPLOYMENT.md](DEPLOYMENT.md).
