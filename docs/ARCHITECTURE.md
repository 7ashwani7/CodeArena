# CodeArena — System Architecture & Design Specification

> **Phase 01 Deliverable**  
> **Status:** Active & Verified Architecture  
> **Target Audience:** Engineering Team, System Architects, Technical Evaluators  
> **Repository:** [CodeArena (GitHub: 7ashwani7/CodeArena)](https://github.com/7ashwani7/CodeArena)

---

## 1. Architectural Principles

CodeArena is designed according to five foundational architectural principles:

1. **Strict Separation of Concerns**: Decoupled Single Page Application (SPA) frontend, stateless REST API backend, managed document persistence, and isolated code evaluation sandbox.
2. **Zero Code Execution on Application Servers**: Arbitrary user-submitted code is NEVER executed inside the Node.js runtime. All untrusted executions are dispatched to a hardened Judge0 containerized sandbox.
3. **Defense-in-Depth Security**: Multi-layered defense incorporating HTTP-only cookies, signed CSRF verification, rate-limiting, source-code size limits, and cryptographic password hashing.
4. **Information Hiding (Zero Testcase Leakage)**: Hidden test cases used for final verdict judging are strictly projected out of all public APIs and never leaked in client network payloads.
5. **Standard Web Technologies**: Pure JavaScript (ESM + JSX) without unnecessary transpilation complexity, verified by ultra-fast native linting (`oxlint`) and modular CSS.

---

## 2. High-Level System Architecture

```mermaid
graph TD
    UserClient["Web Browser / Client (Desktop & Mobile)"]
    
    subgraph FrontendTier["Frontend Tier (Vercel CDN / Vite Dev Server)"]
        ReactApp["React 19 SPA (React Router v7)"]
        Monaco["Monaco Code Editor (VS Code Kernel)"]
        Contexts["State: Auth, Theme & Toast Contexts"]
        LayoutShell["Layout: MainLayout Shell"]
    end
    
    subgraph APITier["Backend API Tier (Render Service / Node.js)"]
        ExpressApp["Express.js Server (Node.js)"]
        SecurityMW["Security: Helmet + Production CORS"]
        CSRFMW["CSRF Guard: Signed Double-Submit Cookie"]
        RateLimiters["Rate Limiting (Global, Auth, Submissions)"]
        Controllers["Controllers: Auth, Problem, Submission, User, Health"]
        Services["Services: Problem, User, Submission, Judge0"]
    end
    
    subgraph DataTier["Data Persistence Tier (MongoDB Atlas)"]
        AtlasCluster[("MongoDB Atlas Database")]
        UsersColl[("users")]
        ProblemsColl[("problems")]
        SubmissionsColl[("submissions")]
        ProgressColl[("problemprogress")]
        BookmarksColl[("bookmarks")]
        AuditColl[("auditlogs")]
    end
    
    subgraph ExecutionTier["Remote Code Execution Sandbox (Judge0)"]
        Judge0API["Judge0 REST API (CE / RapidAPI / Self-Hosted)"]
        ContainerBox["Hardened Sandbox (Docker + cgroups + seccomp)"]
    end
    
    UserClient <-->|"HTTPS (SPA Routing)"| ReactApp
    ReactApp --> LayoutShell
    ReactApp --> Contexts
    ReactApp --> Monaco
    ReactApp -->|"REST API Requests (Credentials Included)"| ExpressApp
    ExpressApp --> SecurityMW
    SecurityMW --> CSRFMW
    CSRFMW --> RateLimiters
    RateLimiters --> Controllers
    Controllers --> Services
    Services -->|"Mongoose ODM Queries & Aggregations"| AtlasCluster
    Services -->|"Execute Code via HTTPS / Stdin"| Judge0API
    Judge0API --> ContainerBox
```

---

## 3. Tier-by-Tier Architectural Breakdown

### 3.1 Frontend Tier (`client/`)

- **Core Framework**: React 19 + Vite 8 Single Page Application.
- **Routing**: `react-router-dom` v7 with client-side history, nested layouts, protected routes (`ProtectedRoute`), and administrative authorization boundaries (`AdminRoute`).
- **Editor Engine**: `@monaco-editor/react` (v4.7.0) hosting the VS Code editor kernel. Provides syntax highlighting, auto-closing brackets, code folding, indentation rules, and language switching for JavaScript, Python, C++, and Java.
- **Styling Architecture**: Modular CSS (`*.module.css`) scoped per component, supplemented by shared CSS design tokens (`client/src/styles/variables.css`) supporting dynamic light/dark themes.
- **State Management**: React Context providers:
  - `AuthContext`: Authenticated user session, login, registration, logout, profile state.
  - `ThemeContext`: Dark/light mode toggle synchronized with `localStorage` and `data-theme` DOM attribute.
  - `ToastContext`: Transient feedback notifications (success, warning, error, info).
- **Data Visualizations**: `recharts` for user submission activity charts, acceptance rate meters, and difficulty distributions.

---

### 3.2 Backend API Tier (`server/`)

- **Runtime & Server**: Node.js (v22+) running Express 4.21 with native ECMAScript Modules (`"type": "module"`).
- **Layered Structure**:
  ```
  HTTP Request 
     └──> Middleware (Helmet, CORS, RequestLogger, RateLimiter, CookieParser, CSRF)
          └──> Validator (express-validator rules)
               └──> Controller (HTTP mapping, status codes)
                    └──> Service (Business logic, calculations, orchestration)
                         └──> Model / Data Access (Mongoose ODM schemas & queries)
                              └──> Response Formatter (standardized success/error envelopes)
  ```
- **Authentication**:
  - JWT tokens signed with HMAC SHA-256 (`jsonwebtoken`).
  - Access Token: Short-lived (15 minutes), stored in `httpOnly`, `Secure`, `SameSite=Lax` cookie.
  - Refresh Token: Long-lived (7 days), persisted in database (`RefreshToken` model) with rotation upon refresh.
  - Bearer Token Support: Automatic fallback reading `Authorization: Bearer <token>` header for cross-origin setups.
- **CSRF Protection**: Double-submit cookie pattern (`_csrf` signed cookie verified against `x-csrf-token` header).

---

### 3.3 Database & Data Persistence Tier (`server/src/models/`)

MongoDB Atlas document store managed via Mongoose 8.13 ODM.

```mermaid
erDiagram
    User ||--o{ Submission : submits
    User ||--o{ ProblemProgress : achieves
    User ||--o{ Bookmark : saves
    User ||--o{ RefreshToken : owns
    User ||--o{ AuditLog : executes
    Problem ||--o{ Submission : evaluates
    Problem ||--o{ ProblemProgress : tracked_in
    Problem ||--o{ Bookmark : referenced_by

    User {
        ObjectId _id PK
        string name
        string username UK
        string email UK
        string passwordHash
        string role "user | admin"
        string bio
        date createdAt
    }

    Problem {
        ObjectId _id PK
        string title
        string slug UK
        string description
        string difficulty "Easy | Medium | Hard"
        string[] topics
        string[] constraints
        Example[] examples
        JudgeTestCase[] judgeTestCases "projected out"
        Object starterCode
        boolean isPublished
        int totalSubmissions
        int acceptedSubmissions
    }

    Submission {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId problemId FK
        string language "javascript | python | cpp | java"
        string sourceCode
        string status "Accepted | Wrong Answer | Time Limit Exceeded | ..."
        float executionTimeMs
        float memoryKb
        int testCasesPassed
        int totalTestCases
        date createdAt
    }

    ProblemProgress {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId problemId FK
        string status "solved | attempted"
        int attemptsCount
        date lastAttemptedAt
        date solvedAt
    }

    Bookmark {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId problemId FK
        date createdAt
    }

    AuditLog {
        ObjectId _id PK
        string action
        string targetType
        ObjectId targetId
        ObjectId adminId FK
        string ipAddress
        date timestamp
    }
```

---

### 3.4 Code Execution Sandbox Tier (`judge0.service.js`)

Code execution is isolated through a remote Judge0 CE service instance.

- **Language Registry**:
  - `javascript`: Judge0 Language ID `63` (Node.js 12.14.0)
  - `python`: Judge0 Language ID `71` (Python 3.8.1)
  - `cpp`: Judge0 Language ID `54` (GCC 9.2.0)
  - `java`: Judge0 Language ID `62` (OpenJDK 13.0.1)
- **Sandbox Guardrails**:
  - CPU Time Limit: `2.0` seconds
  - Memory Limit: `128,000` KB (128 MB)
  - Wall Time Limit: `5.0` seconds
  - Max Source Code Size: `64` KB
- **Execution Harness**: Code is automatically wrapped with an I/O driver that reads inputs from `stdin`, converts inputs to appropriate types, invokes the target function, and formats outputs to `stdout`.
- **Output Comparator**: Normalizes line endings (`\r\n` -> `\n`), strips trailing whitespace, performs JSON semantic comparison where applicable, and compares floating-point numbers within `1e-6` tolerance.

---

## 4. Standard API Contracts & Envelope

All API endpoints follow a uniform JSON response contract:

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Optional confirmation message",
  "meta": {
    "page": 1,
    "limit": 10,
    "totalItems": 18,
    "totalPages": 2,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request parameters or payload",
    "details": [
      {
        "field": "difficulty",
        "message": "Difficulty must be one of: Easy, Medium, Hard"
      }
    ]
  }
}
```

---

## 5. Deployment Topology

- **Frontend Hosting**: Vercel CDN (`vercel.json` provides SPA routing rewrites and `/api` reverse proxying).
- **Backend Hosting**: Render Web Service (`render.yaml` declares standard Node service, auto-deploy from `main` branch).
- **Database**: MongoDB Atlas M0 Free Tier / Dedicated Cluster.
- **Sandbox**: Judge0 CE instance (self-hosted Docker instance or RapidAPI managed service).
