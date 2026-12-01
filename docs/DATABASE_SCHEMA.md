# CodeArena Database Schema Specification

CodeArena persists data in **MongoDB** (MongoDB Atlas in production; `mongodb-memory-server` fallback in local dev/test when external MongoDB is unreachable) via **Mongoose 8.13.0** (`server/src/models/*.js`).

When `NODE_ENV=production`, [db.js](../server/src/config/db.js) connects with `serverSelectionTimeoutMS: 10000`, `maxPoolSize: 10`, and `autoIndex: false`, then triggers non-blocking `model.createIndexes()` across registered Mongoose models at startup.

---

## Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Submission : submits
    User ||--o{ ProblemProgress : tracks
    User ||--o{ Bookmark : saves
    User ||--o{ RefreshToken : owns
    User ||--o{ AuditLog : performs
    Problem ||--o{ Submission : evaluated_in
    Problem ||--o{ ProblemProgress : tracked_by
    Problem ||--o{ Bookmark : bookmarked_in

    User {
        ObjectId _id PK
        string name
        string username UK
        string email UK
        string passwordHash "select: false"
        string role "user | admin"
        string avatar
        string avatarUrl
        string bio "max 500"
        string targetRole "default Software Engineer"
        date createdAt
        date updatedAt
    }

    Problem {
        ObjectId _id PK
        string title "max 200"
        string slug UK
        string description
        string inputFormat
        string outputFormat
        string explanation
        string difficulty "Easy | Medium | Hard"
        string[] topics
        string[] constraints
        Example[] examples "embedded _id: false"
        JudgeTestCase[] judgeTestCases "select: false, hidden in public JSON"
        object starterCode "javascript, python, cpp, java"
        number timeLimitMs "250..15000, default 2000"
        number memoryLimitMb "16..512, default 128"
        string publicationStatus "published | draft | archived"
        number acceptanceRate "0..100"
        number submissionCount
        number acceptedCount
        date createdAt
        date updatedAt
    }

    Submission {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId problemId FK
        string language "javascript | python | cpp | java"
        string sourceCode "max 65536 chars"
        string status "SUBMISSION_VERDICTS"
        string verdict "SUBMISSION_VERDICTS (synced)"
        number passedTestCases
        number totalTestCases
        object testCaseCounts "passed, total (synced)"
        number executionTimeMs
        number memoryUsageKb
        date submittedAt
        string safeErrorDetails "max 2048 chars"
        date createdAt
        date updatedAt
    }

    ProblemProgress {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId problemId FK
        string status "Attempted | Solved"
        date solvedAt
        ObjectId bestSubmissionId FK
        number attemptsCount "min 1"
        date createdAt
        date updatedAt
    }

    Bookmark {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId problemId FK
        date createdAt
        date updatedAt
    }

    RefreshToken {
        ObjectId _id PK
        ObjectId userId FK
        string tokenHash UK "SHA-256 session hash"
        date expiresAt "TTL index"
        boolean isRevoked
        date revokedAt
        string userAgent
        string ipAddress
        date createdAt
        date updatedAt
    }

    AuditLog {
        ObjectId _id PK
        string action "enum"
        string targetType "default Problem"
        ObjectId targetId
        string targetTitle
        ObjectId adminId FK
        string adminUsername
        mixed details
        string ipAddress
        date createdAt
        date updatedAt
    }
```

---

## Collections & Schemas

### 1. `users` (`User`)

Source: [server/src/models/User.js](../server/src/models/User.js)

| Field | Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `name` | `String` | `trim: true`, `default: ''` | Sanitized against `<`/`>` in auth and profile validators (`max 60` via validators) |
| `username` | `String` | `required`, `unique`, `trim`, `lowercase`, `minlength: 3`, `maxlength: 30`, `/^[a-zA-Z0-9_]+$/` | Normalized lowercase for case-insensitive uniqueness |
| `email` | `String` | `required`, `unique`, `trim`, `lowercase`, `maxlength: 254`, `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` | Primary login identifier |
| `passwordHash` | `String` | `required`, `select: false` | `bcryptjs` hash (`SALT_ROUNDS = 12`); stripped in `toJSON` |
| `role` | `String` | `enum: ['user', 'admin']`, `default: 'user'` | Authorizes `/api/admin/*` and `/api/problems` mutations |
| `avatar` | `String` | `trim: true`, `default: ''` | `toJSON` normalizes `ret.avatar = ret.avatar || ret.avatarUrl \|\| ''` |
| `avatarUrl` | `String` | `trim: true`, `default: ''` | Synchronized on profile updates |
| `bio` | `String` | `trim: true`, `default: ''`, `maxlength: 500` | Publicly visible profile biography |
| `targetRole` | `String` | `trim: true`, `default: 'Software Engineer'`, `maxlength: 100` | Profile preparation focus |
| `createdAt` / `updatedAt` | `Date` | Mongoose `timestamps: true` | Auto-managed |

**Indexes:**
- `{ username: 1 }` (`unique`)
- `{ email: 1 }` (`unique`)
- `{ role: 1 }`
- `{ createdAt: -1 }`

---

### 2. `problems` (`Problem`)

Source: [server/src/models/Problem.js](../server/src/models/Problem.js)

| Field | Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `title` | `String` | `required`, `trim`, `maxlength: 200` | Display title |
| `slug` | `String` | `required`, `unique`, `trim`, `lowercase`, `index: true` | Reserved slugs `admin`, `all` blocked by validator |
| `description` | `String` | `required` | Full problem statement |
| `inputFormat` | `String` | `trim: true`, `default: ''` | Specification input section |
| `outputFormat` | `String` | `trim: true`, `default: ''` | Specification output section |
| `explanation` | `String` | `trim: true`, `default: ''` | Hints / approach notes |
| `difficulty` | `String` | `required`, `enum: ['Easy', 'Medium', 'Hard']`, `index: true` | Filter/difficulty stats |
| `topics` | `[String]` | `default: []`, `index: true` | Topic tags for filtering & mastery |
| `constraints` | `[String]` | `default: []` | Bounds & constraints list |
| `examples` | `[exampleSchema]` | `default: []`, `{ _id: false }`: `{ input, output, explanation }` | Public sample walkthroughs |
| `starterCode` | `Object` | `{ javascript, python, cpp, java }` (`String`, `default: ''`) | Initial editor templates per language |
| `timeLimitMs` | `Number` | `default: 2000`, `min: 250`, `max: 15000` | Per-problem Judge0 CPU time budget |
| `memoryLimitMb` | `Number` | `default: 128`, `min: 16`, `max: 512` | Per-problem Judge0 memory limit |
| `publicationStatus` | `String` | `enum: ['published', 'draft', 'archived']`, `default: 'published'`, `index: true` | Non-published problems hidden from public routes |
| `judgeTestCases` | `[judgeTestCaseSchema]` | `select: false`, `default: []`, `{ _id: false }`: `{ input, expectedOutput, isHidden }` | Strictly excluded from public queries & `toJSON` |
| `acceptanceRate` | `Number` | `default: 0`, `min: 0`, `max: 100` | Problem acceptance percentage |
| `submissionCount` | `Number` | `default: 0`, `min: 0` | Total evaluation counter |
| `acceptedCount` | `Number` | `default: 0`, `min: 0` | Accepted counter |
| `createdAt` / `updatedAt` | `Date` | Mongoose `timestamps: true` | Auto-managed |

**Indexes:**
- `{ slug: 1 }` (`unique`)
- `{ difficulty: 1 }`, `{ topics: 1 }`, `{ publicationStatus: 1 }`
- `{ publicationStatus: 1, difficulty: 1 }`
- `{ publicationStatus: 1, topics: 1 }`
- `{ publicationStatus: 1, createdAt: -1 }`
- `{ publicationStatus: 1, title: 1 }`
- `{ publicationStatus: 1, acceptanceRate: -1, submissionCount: -1 }`

**Middleware Hooks:**
- `pre('deleteOne', { document: false, query: true })` and `post('findOneAndDelete')` automatically cascade-delete related `Bookmark` and `ProblemProgress` records. Note that `Submission` cleanup is gated in [problem.service.js](../server/src/services/problem.service.js) (`force=true` confirmation required).

---

### 3. `submissions` (`Submission`)

Source: [server/src/models/Submission.js](../server/src/models/Submission.js)

`SUBMISSION_VERDICTS`: `['Pending', 'Accepted', 'Wrong Answer', 'Time Limit Exceeded', 'Memory Limit Exceeded', 'Runtime Error', 'Compilation Error', 'Internal Error']`.

| Field | Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `userId` | `ObjectId` | `ref: 'User'`, `required`, `index: true` | Submitter |
| `problemId` | `ObjectId` | `ref: 'Problem'`, `required`, `index: true` | Target problem |
| `language` | `String` | `required`, `enum: ['javascript', 'python', 'cpp', 'java']` | Execution runtime |
| `sourceCode` | `String` | `required`, `maxlength: 65536` | Capped at 64 KB |
| `status` / `verdict` | `String` | `enum: SUBMISSION_VERDICTS`, `default: 'Pending'`, `index: true` | Synchronized by `pre('validate')` hook |
| `passedTestCases` / `totalTestCases` | `Number` | `default: 0`, `min: 0` | Synchronized with `testCaseCounts.{passed, total}` |
| `testCaseCounts` | `Object` | `{ passed: Number, total: Number }` | Legacy compatibility pair |
| `executionTimeMs` | `Number` | `default: null` | Peak Judge0 case runtime |
| `memoryUsageKb` | `Number` | `default: null` | Peak Judge0 case memory |
| `submittedAt` | `Date` | `default: Date.now`, `index: true` | Submission timestamp |
| `safeErrorDetails` | `String` | `default: null`, `maxlength: 2048` | Scrubbed diagnostics without hidden I/O or host internals |
| `createdAt` / `updatedAt` | `Date` | Mongoose `timestamps: true` | Auto-managed |

**Indexes:**
- `{ userId: 1 }`, `{ problemId: 1 }`, `{ status: 1 }`, `{ verdict: 1 }`, `{ submittedAt: 1 }`
- `{ userId: 1, problemId: 1, createdAt: -1 }`
- `{ userId: 1, createdAt: -1 }`
- `{ userId: 1, status: 1, createdAt: -1 }`
- `{ userId: 1, verdict: 1, submittedAt: -1 }`
- `{ userId: 1, language: 1, createdAt: -1 }`
- `{ problemId: 1, status: 1 }`
- `{ createdAt: -1 }`, `{ submittedAt: -1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }`

---

### 4. `problemprogresses` (`ProblemProgress`)

Source: [server/src/models/ProblemProgress.js](../server/src/models/ProblemProgress.js)

| Field | Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `userId` | `ObjectId` | `ref: 'User'`, `required` | Owner |
| `problemId` | `ObjectId` | `ref: 'Problem'`, `required` | Target problem |
| `status` | `String` | `enum: ['Attempted', 'Solved']`, `default: 'Attempted'`, `index: true` | Monotonically promotes `Attempted -> Solved` |
| `solvedAt` | `Date` | `default: null` | Timestamp of first accepted solve |
| `bestSubmissionId` | `ObjectId` | `ref: 'Submission'`, `default: null` | Reference submission |
| `attemptsCount` | `Number` | `default: 1`, `min: 1` | Incremented on evaluations |
| `createdAt` / `updatedAt` | `Date` | Mongoose `timestamps: true` | Auto-managed |

**Indexes:**
- `{ userId: 1, problemId: 1 }` (`unique: true`) — prevents duplicate progress documents under concurrency
- `{ userId: 1, status: 1 }`

---

### 5. `bookmarks` (`Bookmark`)

Source: [server/src/models/Bookmark.js](../server/src/models/Bookmark.js)

| Field | Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `userId` | `ObjectId` | `ref: 'User'`, `required`, `index: true` | Bookmark owner |
| `problemId` | `ObjectId` | `ref: 'Problem'`, `required`, `index: true` | Saved problem |
| `createdAt` / `updatedAt` | `Date` | Mongoose `timestamps: true` | Used for chronological sorting |

**Indexes:**
- `{ userId: 1, problemId: 1 }` (`unique: true`) — prevents duplicate bookmarks
- `{ userId: 1, createdAt: -1 }`

---

### 6. `refreshtokens` (`RefreshToken`)

Source: [server/src/models/RefreshToken.js](../server/src/models/RefreshToken.js)

Functions as a **server-side session registry / revocation table** referenced by the `sessionHash` claim embedded in `codearena_token` JWTs (7-day TTL). Raw tokens are never stored; only SHA-256 hashes are persisted.

| Field | Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `userId` | `ObjectId` | `ref: 'User'`, `required`, `index: true` | Session owner |
| `tokenHash` | `String` | `required`, `unique: true`, `index: true` | SHA-256 digest of session token |
| `expiresAt` | `Date` | `required` | Session expiry timestamp |
| `isRevoked` | `Boolean` | `default: false`, `index: true` | Set `true` on `POST /api/auth/logout` |
| `revokedAt` | `Date` | `default: null` | Revocation timestamp |
| `userAgent` | `String` | `default: ''` | Client user-agent metadata |
| `ipAddress` | `String` | `default: ''` | Client IP metadata |
| `createdAt` / `updatedAt` | `Date` | Mongoose `timestamps: true` | Auto-managed |

**Indexes:**
- `{ tokenHash: 1 }` (`unique`)
- `{ userId: 1 }`, `{ isRevoked: 1 }`
- `{ expiresAt: 1 }` (`expireAfterSeconds: 0` MongoDB TTL auto-prune)

---

### 7. `auditlogs` (`AuditLog`)

Source: [server/src/models/AuditLog.js](../server/src/models/AuditLog.js)

| Field | Type | Constraints / Defaults | Notes |
| --- | --- | --- | --- |
| `action` | `String` | `required`, `enum: ['CREATE_PROBLEM', 'UPDATE_PROBLEM', 'TOGGLE_PUBLICATION', 'DELETE_PROBLEM', 'CREATE_ADMIN', 'UPDATE_USER_ROLE']`, `index: true` | Audited administrative action |
| `targetType` | `String` | `required`, `default: 'Problem'` | Dynamic `refPath` (`Problem`, `User`) |
| `targetId` | `ObjectId` | `refPath: 'targetType'`, `index: true` | Target resource ObjectId |
| `targetTitle` | `String` | `default: ''`, `trim: true` | Human-readable label preserved even after deletion |
| `adminId` | `ObjectId` | `ref: 'User'`, `required`, `index: true` | Acting administrator |
| `adminUsername` | `String` | `required`, `trim: true` | Acting username snapshot |
| `details` | `Mixed` | `default: {}` | Action-specific change metadata |
| `ipAddress` | `String` | `default: ''` | Admin client IP |
| `createdAt` / `updatedAt` | `Date` | Mongoose `timestamps: true` | Event timestamp |

**Indexes:**
- `{ createdAt: -1 }`
- `{ action: 1, createdAt: -1 }`
