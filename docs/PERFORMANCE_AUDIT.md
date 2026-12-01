# CodeArena Performance Audit (Phase 15)

**Audit Scope:** MongoDB indexing, aggregation pipelines, pagination & payload sizes, HTTP compression & cache headers, API response optimization, React route lazy loading, and Vite production bundle analysis.

---

## 1. Executive Summary & Measured Improvements

| Area | Baseline Before Audit | After Phase 15 Optimizations |
| :--- | :--- | :--- |
| **Initial JS Entry Bundle (`dist/assets/index-*.js`)** | **`1,489.15 kB`** (`404.48 kB` gzip) — single monolithic bundle (>500 kB warning) | **`55.03 kB` – `55.67 kB`** (`15.98 kB` gzip) — **96.3% smaller initial script** |
| **Route Code Splitting** | All 10 pages + Monaco Editor + Recharts eagerly loaded on `/` | 9 secondary/heavy routes loaded on demand via `React.lazy` + `Suspense` |
| **Vendor Chunking** | None (entire vendor tree in `index-*.js`) | Split into `react-vendor` (`247.70 kB`), `charts-vendor` (`364.95 kB`), `editor-vendor` (`13.98 kB`), `icons-vendor` (`596.37 kB`*) |
| **Catalog Facets Aggregation** | Re-aggregated all published problems on every `GET /api/problems` | 30-second in-memory TTL cache with immediate invalidation on admin problem writes |
| **Admin Submission Feed Pipeline** | Executed `$lookup` across `users` + `problems` before `$skip` / `$limit` | Slices `$skip` + `$limit` **before** `$lookup` when no cross-collection `search` filter is active |
| **HTTP Compression & Caching** | Uncompressed JSON responses; no `Cache-Control` headers | Built-in `gzip` compression (>=1 KB JSON) + explicit `no-store` (private) / `max-age=30` (public catalog) headers |
| **Database Indexes** | Missing indexes on `User.role`, `User.createdAt`, `Submission.createdAt`, `Submission.submittedAt` | Added targeted single & compound indexes to support overview analytics and submission monitoring |

*\*Note on `icons-vendor`: Profiling the `vite build` output revealed that the installed `lucide-react` package currently resolves its CJS entry (`dist/cjs/lucide-react.js`, `596.37 kB` minified / `150.29 kB` gzip) because only `.mjs.map` files exist under `node_modules/lucide-react/dist/esm` without `.mjs` sources. Isolating it into `icons-vendor` keeps it out of `react-vendor` and route chunks and makes it long-term cacheable; reinstalling `lucide-react` cleanly in CI/production where `.mjs` files exist enables ESM tree-shaking of unused icons.*

---

## 2. Database Indexing Audit

All seven Mongoose models were audited against actual runtime `.find()`, `.countDocuments()`, and `.aggregate()` queries:

- **`Problem` (`server/src/models/Problem.js`):**
  - Existing unique/compound indexes cover `{ slug: 1 }`, `{ publicationStatus: 1, difficulty: 1 }`, `{ publicationStatus: 1, topics: 1 }`, `{ publicationStatus: 1, createdAt: -1 }`, `{ publicationStatus: 1, title: 1 }`, `{ publicationStatus: 1, acceptanceRate: -1, submissionCount: -1 }`.
- **`Bookmark` (`server/src/models/Bookmark.js`):**
  - `{ userId: 1, problemId: 1 }` (`unique: true`) prevents duplicates and supports O(1) toggle checks; `{ userId: 1, createdAt: -1 }` covers paginated bookmark feeds.
- **`ProblemProgress` (`server/src/models/ProblemProgress.js`):**
  - `{ userId: 1, problemId: 1 }` (`unique: true`) and `{ userId: 1, status: 1 }` cover catalog status annotation and profile solved breakdowns.
- **`RefreshToken` (`server/src/models/RefreshToken.js`):**
  - Unique `{ tokenHash: 1 }` and TTL index `{ expiresAt: 1 }` (`expireAfterSeconds: 0`) prune expired sessions automatically.
- **`AuditLog` (`server/src/models/AuditLog.js`):**
  - `{ createdAt: -1 }` and `{ action: 1, createdAt: -1 }` support filtered admin audit pagination.
- **`User` (`server/src/models/User.js`) — Fixed:**
  - Added `{ role: 1 }` (supports admin role counts and role filters) and `{ createdAt: -1 }` (supports user growth timelines and sorted user management lists).
- **`Submission` (`server/src/models/Submission.js`) — Fixed:**
  - Retained per-user indexes (`{ userId: 1, problemId: 1, createdAt: -1 }`, `{ userId: 1, createdAt: -1 }`, `{ userId: 1, status: 1, createdAt: -1 }`, `{ userId: 1, verdict: 1, submittedAt: -1 }`, `{ userId: 1, language: 1, createdAt: -1 }`, `{ problemId: 1, status: 1 }`).
  - Added `{ createdAt: -1 }`, `{ submittedAt: -1, createdAt: -1 }`, and `{ status: 1, createdAt: -1 }` for platform-wide 24h metrics, daily submission timelines, and sorted admin submission monitoring.

---

## 3. Query & API Response Optimizations

1. **Pre-Lookup Pagination Slice (`server/src/services/admin.service.js`):**
   - `listAdminSubmissions` previously executed two `$lookup` joins (`users`, `problems`) across all matching submissions prior to `$facet` pagination. When no cross-collection `search` string is active, the pipeline now performs `$sort` + `$skip` + `$limit` **first** using the new `{ submittedAt: -1, createdAt: -1 }` index and joins at most `limit` (15) rows.
2. **Facet Aggregation Caching (`server/src/services/problem.service.js`):**
   - `getCatalogFacets` runs a 30-second in-memory TTL cache for published topic and difficulty facet counts (`NODE_ENV !== 'test'`), invalidated via `invalidateCatalogFacetsCache()` whenever `createProblem`, `updateProblem`, `updatePublicationStatus`, or `deleteProblem` executes.
3. **Pagination Enforcement Across All Collection Endpoints:**
   - Verified bounded `limit` validation across `GET /api/problems` (`max 50`), `GET /api/submissions/me` (`max 50`), `GET /api/users/me/bookmarks` (`max 50`), `GET /api/users/:username/submissions` (`max 50`), `GET /api/admin/users` (`max 100`), `GET /api/admin/submissions` (`max 100`), `GET /api/problems/admin/all` (`max 100`), and `GET /api/problems/admin/audit-logs` (`max 100`).
4. **JSON Payload Gzip Compression & Cache Headers (`server/src/middleware/performance.js`):**
   - `gzipJsonCompression` compresses JSON responses >= 1 KB with Node's native `node:zlib` (`Vary: Accept-Encoding, Cookie`) when clients support `gzip`.
   - `apiCacheHeaders` enforces `Cache-Control: no-store, private` on authenticated/private/admin routes (`/api/auth`, `/api/admin`, `/api/problems/admin`, `/api/users/me`, `/api/submissions`) and `Cache-Control: public, max-age=30, stale-while-revalidate=60` on unauthenticated `GET /api/problems*` reads.

---

## 4. Frontend Bundle Analysis, Lazy Loading & Code Splitting

- **Route-Level Code Splitting (`client/src/routes/AppRoutes.jsx`):**
  - `HomePage` stays in the main shell for fast initial paint; `ProblemsPage`, `ProblemDetailPage`, `LoginPage`, `RegisterPage`, `DashboardPage`, `BookmarksPage`, `ProfilePage`, `AdminPage`, and `NotFoundPage` load lazily inside `<Suspense fallback={<RouteLoadingFallback />}>`.
- **Vite / Rolldown Manual Chunks (`client/vite.config.js`):**
  - `react-vendor` (`247.70 kB`, gzip `79.04 kB`): React DOM + React Router runtime.
  - `charts-vendor` (`364.95 kB`, gzip `106.26 kB`): Recharts + D3 — downloaded **only** when visiting `/dashboard`, `/profile`, `/u/:username`, or `/admin`.
  - `editor-vendor` (`13.98 kB`, gzip `4.77 kB`): `@monaco-editor/react` wrapper — downloaded **only** when visiting `/problems/:slug`.
  - Per-route JS chunks range from `0.98 kB` (`NotFoundPage`) to `72.76 kB` (`AdminPage`) with matching modular CSS chunks (`0.54 kB` – `19.84 kB`).
