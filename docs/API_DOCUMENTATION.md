# CodeArena REST API Documentation

**Base URL (Dev / Vercel Proxy):** `/api` (e.g., `http://localhost:5000/api`)  
**Request Limit:** `100kb` JSON / URL-encoded body ([server/src/app.js](../server/src/app.js))  
**Credentials & Cookies:** All cookie-authenticated requests send `codearena_token` (`HttpOnly` JWT) and `codearena_csrf` (`X-CSRF-Token` header or `X-Requested-With: XMLHttpRequest`).

---

## Response Envelope

Every response uses the helpers in [server/src/utils/apiResponse.js](../server/src/utils/apiResponse.js):

```json
// Success
{
  "success": true,
  "data": {},
  "message": "Optional message",
  "meta": { "page": 1, "limit": 10, "totalItems": 18, "totalPages": 2, "hasNextPage": true, "hasPrevPage": false }
}

// Error
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error",
    "details": [{ "field": "...", "message": "..." }]
  }
}
```

### Rate Limits (`NODE_ENV !== 'test'`)

| Limiter | Window | Max Requests | Scope |
| --- | --- | --- | --- |
| `apiRateLimiter` | 15 minutes | 300 | All `/api/*` |
| `authRateLimiter` | 15 minutes | 30 | `POST /api/auth/register`, `POST /api/auth/login` |
| `submissionRateLimiter` | 1 minute | 20 | `POST /api/submissions/run`, `POST /api/submissions` |

---

## 1. Health Diagnostics

### `GET /api/health`
- **Access:** Public
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "status": "healthy",
      "service": "CodeArena API",
      "version": "1.0.0",
      "environment": "production",
      "uptimeSeconds": 120,
      "timestamp": "2026-12-01T00:00:00.000Z",
      "codeExecutionConfigured": true,
      "database": {
        "status": "connected",
        "readyState": 1,
        "databaseName": "codearena"
      }
    }
  }
  ```

---

## 2. Authentication & Session Control (`/api/auth`)

Source: [auth.routes.js](../server/src/routes/auth.routes.js), [auth.controller.js](../server/src/controllers/auth.controller.js), [auth.validator.js](../server/src/validators/auth.validator.js)

### `POST /api/auth/register`
- **Access:** Public (`authRateLimiter`)
- **Body:** `{ "username": "3-30 [a-zA-Z0-9_]", "email": "<valid <=254>", "password": "8..128 chars", "name"?: "<=60 chars", "avatar"?: "https://|http://|/..." }`
- **Response (`201 Created`):** Sets `codearena_token` (`HttpOnly`) & `codearena_csrf` cookies; returns `{ "user": {...}, "csrfToken": "..." }`. Does **not** return raw JWT in JSON.

### `POST /api/auth/login`
- **Access:** Public (`authRateLimiter`)
- **Body:** `{ "email"?: string, "username"?: string, "password": string, "rememberMe"?: boolean }`
- **Response (`200 OK`):** Sets `codearena_token` & `codearena_csrf` cookies; returns `{ "user": {...}, "csrfToken": "..." }`.

### `POST /api/auth/logout`
- **Access:** `optionalAuth` + CSRF check
- **Behavior:** Marks matching `RefreshToken` session `isRevoked = true` and clears `codearena_token` + `codearena_csrf` cookies (`200 OK`).

### `GET /api/auth/csrf`
- **Access:** Public
- **Response (`200 OK`):** `{ "csrfToken": "<hex>" }` (also sets `codearena_csrf` cookie if missing).

### `GET /api/auth/me`
- **Access:** Private (`requireAuth`)
- **Response (`200 OK`):** `{ "user": { "_id", "name", "username", "email", "role", "avatar", "avatarUrl", "bio", "targetRole", "createdAt", "updatedAt" } }`

### `GET /api/auth/admin-check`
- **Access:** Admin (`requireAuth`, `requireRole('admin')`)
- **Response (`200 OK`):** `{ "authorized": true, "role": "admin", "adminUser": "<username>" }`

---

## 3. Problem Catalogue & Problem/Test Case Management (`/api/problems`)

Source: [problem.routes.js](../server/src/routes/problem.routes.js), [problem.controller.js](../server/src/controllers/problem.controller.js), [problem.validator.js](../server/src/validators/problem.validator.js)

> **Security Guarantee:** Public problem routes (`GET /api/problems`, `GET /api/problems/:slug`) return only `publicationStatus: 'published'` records and strictly exclude `judgeTestCases`.

### Public / Optional-Auth Endpoints

- **`GET /api/problems`** (`optionalAuth`, `Cache-Control: public, max-age=30, stale-while-revalidate=60` when unauthenticated)
  - **Query Params:**
    - `page` (>= 1 integer), `limit` (1..50, default 10)
    - `difficulty` (`Easy | Medium | Hard`)
    - `topic` (string `<= 100`)
    - `search` (string `<= 100`, regex-escaped)
    - `status` (`all | solved | attempted | unsolved`, annotated when authenticated)
    - `sort` (`newest | oldest | title_asc | title_desc | difficulty_asc | difficulty_desc | acceptance_desc | acceptance_asc`)
    - `bookmarked` (`true | false`)
  - **Response (`200 OK`):** Array of problem summaries (with `status`, `isBookmarked`, `hasReliableAcceptance`, normalized `acceptanceRate`) + `meta` (pagination + `facets` for `difficulties` & `topics`).

- **`GET /api/problems/:slug`** (`optionalAuth`)
  - **Params:** `slug` (`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, `2..100` chars)
  - **Response (`200 OK`):** Full problem statement including `inputFormat`, `outputFormat`, `explanation`, `constraints`, `examples`, `starterCode`, `timeLimitMs`, `memoryLimitMb`, `userProgress`, `isBookmarked`, and `relatedProblems` (`404` if draft/archived/missing).

### Admin-Only Problem & Test Case Endpoints (`requireAuth`, `requireRole('admin')`)

- **`GET /api/problems/admin/all`**
  - **Query Params:** `page` (>= 1), `limit` (1..100), `difficulty` (`all | Easy | Medium | Hard`), `publicationStatus` (`all | published | draft | archived`), `topic`, `search`.
  - **Response (`200 OK`):** Problem summaries including `sampleTestCases`, `hiddenTestCases`, `totalTestCases` counts (when `page` or `limit` omitted, returns full array; when paginated, includes `meta`).
- **`GET /api/problems/admin/:id`** — Full problem document including `judgeTestCases` for editing.
- **`POST /api/problems`** (`201 Created`) — Create problem (`title`, `slug` [blocked: `admin`, `all`], `difficulty`, `description`, optional `inputFormat`, `outputFormat`, `explanation`, `topics` <= 20, `constraints`, `examples`, `starterCode` keys `[javascript, python, cpp, java]`, `timeLimitMs` `250..15000`, `memoryLimitMb` `16..512`, `publicationStatus`, `judgeTestCases` <= 100). Logs `CREATE_PROBLEM`.
- **`PUT /api/problems/:id`** (`200 OK`) — Full problem update with duplicate slug protection (`409 DUPLICATE_SLUG`). Logs `UPDATE_PROBLEM`.
- **`PATCH /api/problems/:id/publication`** (`200 OK`) — Body `{ "publicationStatus": "published" | "draft" | "archived" }`. Logs `TOGGLE_PUBLICATION`.
- **`DELETE /api/problems/:id?force=true`** (`200 OK`) — Refuses deletion (`409 PROBLEM_HAS_SUBMISSIONS`) if submissions exist unless `force=true`. Cleans up related `Bookmark`, `ProblemProgress`, and (when forced) `Submission` docs. Logs `DELETE_PROBLEM`.
- **`GET /api/problems/admin/:id/test-cases`** — Lists test cases `{ input, expectedOutput, isHidden, index }` + `{ total, sample, hidden }` summary.
- **`POST /api/problems/admin/:id/test-cases`** (`201 Created`) — Body `{ "input": string, "expectedOutput": string, "isHidden"?: boolean }`.
- **`PUT /api/problems/admin/:id/test-cases/:index`** (`200 OK`) — Updates test case at 0-based `index`.
- **`DELETE /api/problems/admin/:id/test-cases/:index`** (`200 OK`) — Rejects deleting the last remaining judge test case if `publicationStatus === 'published'` (`400 LAST_TEST_CASE_PUBLISHED`).
- **`GET /api/problems/admin/audit-logs`** — Query: `page`, `limit` (1..100), `action`, `search`. Returns `{ data: [...], meta: { total, page, limit, totalPages } }`.

---

## 4. Code Execution & Submission Judging (`/api/submissions`)

Source: [submission.routes.js](../server/src/routes/submission.routes.js), [submission.controller.js](../server/src/controllers/submission.controller.js), [submission.validator.js](../server/src/validators/submission.validator.js)

All routes enforce `requireAuth`. `POST /run` and `POST /` also apply `submissionRateLimiter`.

### `POST /api/submissions/run`
- **Body:** `{ "problemId": "<ObjectId or slug>", "language": "javascript|python|cpp|java", "sourceCode": "<=64KB", "customInput"?: "<=16KB string>" }`
- **Response (`200 OK`):**
  ```json
  {
    "status": "Accepted",
    "stdout": "[0,1]",
    "stderr": "",
    "compileOutput": null,
    "executionTimeMs": 28,
    "memoryUsageKb": 12400,
    "isCustomRun": true,
    "testCases": [{ "testCaseIndex": 1, "input": "...", "expectedOutput": null, "actualOutput": "...", "stderr": "", "compileOutput": null, "status": "Accepted", "passed": true, "timeMs": 28, "memoryKb": 12400 }],
    "errorDetails": null
  }
  ```

### `POST /api/submissions`
- **Body:** `{ "problemId": "<ObjectId or slug>", "language": "javascript|python|cpp|java", "sourceCode": "<=64KB" }`
- **Behavior:** Executes all `judgeTestCases` via Judge0 CE, evaluates verdicts (`Accepted`, `Wrong Answer`, `Compilation Error`, `Runtime Error`, `Time Limit Exceeded`, `Memory Limit Exceeded`, `Internal Error`), persists `Submission`, updates `ProblemProgress` (`Attempted -> Solved`) and problem counters, never leaks hidden test inputs/expected outputs.
- **Response (`201 Created`):** `{ "id", "problemId", "problemTitle", "problemSlug", "language", "status", "verdict", "passedTestCases", "totalTestCases", "testCaseCounts", "executionTimeMs", "memoryUsageKb", "safeErrorDetails", "submittedAt", "createdAt" }`.

### `GET /api/submissions/me`
- **Query Params:** `page` (>= 1), `limit` (1..50), `problemId` (ObjectId or slug string), `status` (`SUBMISSION_VERDICTS`), `language`, `startDate`, `endDate` (ISO dates).
- **Response (`200 OK`):** Paginated personal submissions + `meta`.

### `GET /api/submissions/:id`
- **Access:** Owner (`submission.userId === req.user._id`) or `admin` (`403` otherwise).

---

## 5. User Profiles, Analytics & Bookmarks (`/api/users`)

Source: [user.routes.js](../server/src/routes/user.routes.js), [user.controller.js](../server/src/controllers/user.controller.js), [user.validator.js](../server/src/validators/user.validator.js)

### Public Profile Routes
- **`GET /api/users/public/:username`** — Sanitizes out private fields (`email`, private bookmarks, draft/archived problems) and returns public user metadata + `overview`, `codingActivity` (streaks & language breakdown), `topicProgress`, `activity`, and `recentAcceptedSubmissions` (max 10). Reserved `me` or invalid usernames return `400`; unknown user returns `404`.
- **`GET /api/users/public/:username/submissions`** — Query: `page`, `limit` (1..50), `type` (`accepted | all`, defaults public accepted/all summary without `sourceCode`), `language`.

### Private User Routes (`requireAuth`)
- **`GET /api/users/me/progress`** — Returns `overview`, `codingActivity`, `topicProgress`, `activity` (last 90 days), `recentSubmissions`, `recentAcceptedSubmissions`, `continueSolving` (`attempted` & `recommended`), and `bookmarkedProblems`.
- **`GET /api/users/me/profile`** — Current profile document.
- **`PUT /api/users/me/profile`** — Body `{ "name"?: <=60, "bio"?: <=500, "targetRole"?: <=100, "avatar"?: url, "avatarUrl"?: url }`.
- **`GET /api/users/me/bookmarks`** — Query: `page`, `limit` (1..50), `search`, `difficulty`, `topic`, `status` (`all | solved | attempted | unsolved`). Returns populated bookmarked problems with user solved status + `meta.facets`.
- **`POST /api/users/me/bookmarks/:problemId`** — Idempotently creates bookmark (`200 OK`).
- **`DELETE /api/users/me/bookmarks/:problemId`** — Removes bookmark (`200 OK`).
- **`POST /api/users/me/bookmarks/:problemId/toggle`** — Toggles bookmark state (`{ "bookmarked": boolean }`).

---

## 6. Platform Admin Control Plane (`/api/admin`)

Source: [admin.routes.js](../server/src/routes/admin.routes.js), [admin.controller.js](../server/src/controllers/admin.controller.js), [admin.validator.js](../server/src/validators/admin.validator.js)

All routes enforce `requireAuth` and `requireRole('admin')`.

- **`GET /api/admin/overview?days=7|30|90`** — Returns `{ users, problems, submissions (total, accepted, acceptanceRate, last24Hours, verdictBreakdown, languageBreakdown), engagement, activityTimeline, topProblems }`.
- **`GET /api/admin/users`** — Query: `page`, `limit` (1..100), `search`, `role` (`all | user | admin`). Never returns `passwordHash`.
- **`PATCH /api/admin/users/:id/role`** — Body `{ "role": "user" | "admin" }`. Prevents self-demotion and demoting the last remaining admin; logs `UPDATE_USER_ROLE` to `AuditLog`.
- **`GET /api/admin/submissions`** — Query: `page`, `limit` (1..100), `search` (username/problem), `status` (`all` or verdict), `language` (`all` or language).
